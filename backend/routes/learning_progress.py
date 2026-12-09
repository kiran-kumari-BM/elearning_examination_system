
from flask import Blueprint, g, jsonify, request
from sqlalchemy import text

from database import db
from utils.auth import require_auth

learning_progress_bp = Blueprint(
    "learning_progress",
    __name__
)


@learning_progress_bp.route(
    "/api/students/<int:student_id>/progress/<int:course_id>",
    methods=["GET"]
)
@require_auth(["STUDENT", "FACULTY", "ADMIN"])
def get_learning_progress(student_id, course_id):
    if (
        g.current_user.get("role") == "STUDENT"
        and g.current_user.get("student_id") != student_id
    ):
        return jsonify({"error": "Access denied."}), 403

    # Step 1: Check whether the student exists
    student = db.session.execute(
        text("""
            SELECT student_id, name
            FROM Student
            WHERE student_id = :student_id
        """),
        {"student_id": student_id}
    ).mappings().first()

    if not student:
        return jsonify({"error": "Student not found"}), 404

    # Step 2: Check whether the course exists
    course = db.session.execute(
        text("""
            SELECT course_id, title
            FROM Course
            WHERE course_id = :course_id
        """),
        {"course_id": course_id}
    ).mappings().first()

    if not course:
        return jsonify({"error": "Course not found"}), 404

    # Step 3: Check whether the student is enrolled
    enrollment = db.session.execute(
        text("""
            SELECT status
            FROM Enrollment
            WHERE student_id = :student_id
              AND course_id = :course_id
        """),
        {
            "student_id": student_id,
            "course_id": course_id
        }
    ).mappings().first()

    if not enrollment:
        return jsonify({"error": "Student is not enrolled in this course"}), 403

    # Step 4: Fetch all lessons and their progress
    result = db.session.execute(
        text("""
            SELECT
                cm.module_id,
                cm.module_title,
                l.lesson_id,
                l.lesson_title,
                l.duration_minutes,
                COALESCE(lp.status, 'Not Started') AS status,
                lp.completed_at
            FROM CourseModule cm
            JOIN Lesson l
                ON cm.module_id = l.module_id
            LEFT JOIN LessonProgress lp
                ON lp.lesson_id = l.lesson_id
                AND lp.student_id = :student_id
            WHERE cm.course_id = :course_id
            ORDER BY cm.sequence_no, l.sequence_no
        """),
        {
            "student_id": student_id,
            "course_id": course_id
        }
    ).mappings().all()

    lessons = [dict(row) for row in result]

    # Step 5: Calculate progress
    total_lessons = len(lessons)

    completed_lessons = sum(
        1 for lesson in lessons
        if lesson["status"] == "Completed"
    )

    in_progress_lessons = sum(
        1 for lesson in lessons
        if lesson["status"] == "In Progress"
    )

    completion_percentage = (
        round((completed_lessons / total_lessons) * 100, 2)
        if total_lessons > 0 else 0
    )

    # Step 6: Return progress information
    return jsonify({
        "student": dict(student),
        "course": dict(course),
        "summary": {
            "total_lessons": total_lessons,
            "completed_lessons": completed_lessons,
            "in_progress_lessons": in_progress_lessons,
            "not_started_lessons": (
                total_lessons - completed_lessons - in_progress_lessons
            ),
            "completion_percentage": completion_percentage
        },
        "lessons": lessons
    })


@learning_progress_bp.route(
    "/api/students/<int:student_id>/lessons/<int:lesson_id>/progress",
    methods=["PUT"]
)
@require_auth(["STUDENT", "FACULTY", "ADMIN"])
def update_lesson_progress(student_id, lesson_id):
    if (
        g.current_user.get("role") == "STUDENT"
        and g.current_user.get("student_id") != student_id
    ):
        return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    status = data.get("status")

    allowed_statuses = [
        "Not Started",
        "In Progress",
        "Completed"
    ]

    if status not in allowed_statuses:
        return jsonify({
            "error": "Invalid status. Use Not Started, In Progress or Completed."
        }), 400

    # Check student
    student = db.session.execute(
        text("SELECT student_id FROM Student WHERE student_id = :id"),
        {"id": student_id}
    ).first()

    if not student:
        return jsonify({"error": "Student not found"}), 404

    # Check lesson and get its course
    lesson = db.session.execute(
        text("""
            SELECT cm.course_id
            FROM Lesson l
            JOIN CourseModule cm ON l.module_id = cm.module_id
            WHERE l.lesson_id = :lesson_id
        """),
        {"lesson_id": lesson_id}
    ).mappings().first()

    if not lesson:
        return jsonify({"error": "Lesson not found"}), 404

    # Verify enrollment
    enrollment = db.session.execute(
        text("""
            SELECT 1
            FROM Enrollment
            WHERE student_id = :student_id
              AND course_id = :course_id
        """),
        {
            "student_id": student_id,
            "course_id": lesson["course_id"]
        }
    ).first()

    if not enrollment:
        return jsonify({
            "error": "Student is not enrolled in this course"
        }), 403

    try:
        db.session.execute(
            text("""
                INSERT INTO LessonProgress
                    (student_id, lesson_id, status, completed_at)
                VALUES
                    (:student_id, :lesson_id, :status,
                     CASE WHEN :status = 'Completed'
                          THEN NOW() ELSE NULL END)
                ON DUPLICATE KEY UPDATE
                    status = :status,
                    completed_at =
                        CASE WHEN :status = 'Completed'
                             THEN NOW() ELSE NULL END
            """),
            {
                "student_id": student_id,
                "lesson_id": lesson_id,
                "status": status
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Lesson progress updated successfully",
            "student_id": student_id,
            "lesson_id": lesson_id,
            "status": status
        })

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Unable to update lesson progress"}), 500


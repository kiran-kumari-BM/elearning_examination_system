
from flask import Blueprint, jsonify, request
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database import db

assignments_bp = Blueprint(
    "assignments",
    __name__
)


# GET ALL ASSIGNMENTS FOR A COURSE
@assignments_bp.route(
    "/api/courses/<int:course_id>/assignments",
    methods=["GET"]
)
def get_course_assignments(course_id):

    # Check whether course exists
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

    # Fetch assignments
    result = db.session.execute(
        text("""
            SELECT
                assignment_id,
                course_id,
                title,
                description,
                due_date,
                max_marks,
                created_at
            FROM Assignment
            WHERE course_id = :course_id
            ORDER BY due_date
        """),
        {"course_id": course_id}
    ).mappings().all()

    return jsonify({
        "course": dict(course),
        "assignments": [dict(row) for row in result]
    })



# SUBMIT AN ASSIGNMENT
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>/submit",
    methods=["POST"]
)
def submit_assignment(assignment_id):

    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    submission_text = data.get("submission_text")
    file_url = data.get("file_url")

    if not student_id or not submission_text:
        return jsonify({
            "error": "Student ID and submission text are required"
        }), 400

    # Check assignment
    assignment = db.session.execute(
        text("""
            SELECT assignment_id, course_id
            FROM Assignment
            WHERE assignment_id = :assignment_id
        """),
        {"assignment_id": assignment_id}
    ).mappings().first()

    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

    # Check enrollment
    enrollment = db.session.execute(
        text("""
            SELECT 1
            FROM Enrollment
            WHERE student_id = :student_id
              AND course_id = :course_id
        """),
        {
            "student_id": student_id,
            "course_id": assignment["course_id"]
        }
    ).first()

    if not enrollment:
        return jsonify({
            "error": "Student is not enrolled in this course"
        }), 403

    try:
        result = db.session.execute(
            text("""
                INSERT INTO AssignmentSubmission
                (assignment_id, course_id, student_id,
                 submission_text, file_url)
                VALUES
                (:assignment_id, :course_id, :student_id,
                 :submission_text, :file_url)
            """),
            {
                "assignment_id": assignment_id,
                "course_id": assignment["course_id"],
                "student_id": student_id,
                "submission_text": submission_text,
                "file_url": file_url
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment submitted successfully",
            "submission_id": result.lastrowid
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Assignment has already been submitted"
        }), 409




# FACULTY: EVALUATE AN ASSIGNMENT SUBMISSION
@assignments_bp.route(
    "/api/submissions/<int:submission_id>/evaluate",
    methods=["PUT"]
)
def evaluate_submission(submission_id):

    data = request.get_json(silent=True) or {}

    marks = data.get("marks")
    feedback = data.get("feedback", "")

    if marks is None:
        return jsonify({"error": "Marks are required"}), 400

    try:
        marks = float(marks)

        if marks < 0:
            return jsonify({"error": "Marks cannot be negative"}), 400

    except (ValueError, TypeError):
        return jsonify({"error": "Marks must be numeric"}), 400

    # Fetch submission and assignment maximum marks
    submission = db.session.execute(
        text("""
            SELECT
                sub.submission_id,
                a.max_marks
            FROM AssignmentSubmission sub
            JOIN Assignment a
                ON sub.assignment_id = a.assignment_id
            WHERE sub.submission_id = :submission_id
        """),
        {"submission_id": submission_id}
    ).mappings().first()

    if not submission:
        return jsonify({"error": "Submission not found"}), 404

    # Validate marks against maximum marks
    if marks > float(submission["max_marks"]):
        return jsonify({
            "error": (
                f"Marks cannot exceed maximum marks "
                f"({submission['max_marks']})"
            )
        }), 400

    try:
        db.session.execute(
            text("""
                UPDATE AssignmentSubmission
                SET marks = :marks,
                    feedback = :feedback
                WHERE submission_id = :submission_id
            """),
            {
                "marks": marks,
                "feedback": feedback,
                "submission_id": submission_id
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment evaluated successfully",
            "submission_id": submission_id,
            "marks": marks,
            "max_marks": float(submission["max_marks"]),
            "feedback": feedback
        })

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to evaluate submission"
        }), 500



# GET STUDENT ASSIGNMENTS AND RESULTS
@assignments_bp.route(
    "/api/students/<int:student_id>/assignments",
    methods=["GET"]
)
def get_student_assignments(student_id):

    # Check student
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

    # Fetch submitted assignments and evaluation details
    result = db.session.execute(
        text("""
            SELECT
                a.assignment_id,
                a.title AS assignment_title,
                a.max_marks,
                a.due_date,
                sub.submission_id,
                sub.submission_text,
                sub.file_url,
                sub.submitted_at,
                sub.marks,
                sub.feedback,
                CASE
                    WHEN sub.marks IS NULL THEN 'Pending'
                    ELSE 'Evaluated'
                END AS evaluation_status
            FROM AssignmentSubmission sub
            JOIN Assignment a
                ON sub.assignment_id = a.assignment_id
            WHERE sub.student_id = :student_id
            ORDER BY sub.submitted_at DESC
        """),
        {"student_id": student_id}
    ).mappings().all()

    return jsonify({
        "student": dict(student),
        "assignments": [
            dict(row) for row in result
        ]
    })




# FACULTY: CREATE A NEW ASSIGNMENT
@assignments_bp.route(
    "/api/assignments",
    methods=["POST"]
)
def create_assignment():

    data = request.get_json(silent=True) or {}

    course_id = data.get("course_id")
    title = data.get("title")
    description = data.get("description", "")
    due_date = data.get("due_date")
    max_marks = data.get("max_marks", 100)

    # Validate required fields
    if course_id is None or not title or not due_date:
        return jsonify({
            "error": "Course ID, title and due date are required"
        }), 400

    # Validate course ID
    try:
        course_id = int(course_id)

        if course_id <= 0:
            raise ValueError

    except (ValueError, TypeError):
        return jsonify({
            "error": "Course ID must be a positive integer"
        }), 400

    # Validate maximum marks
    try:
        max_marks = float(max_marks)

        if not 0 < max_marks <= 100:
            return jsonify({
                "error": "Maximum marks must be between 0 and 100"
            }), 400

    except (ValueError, TypeError):
        return jsonify({
            "error": "Maximum marks must be numeric"
        }), 400

    # Check course existence
    course = db.session.execute(
        text("""
            SELECT course_id
            FROM Course
            WHERE course_id = :course_id
        """),
        {"course_id": course_id}
    ).first()

    if not course:
        return jsonify({
            "error": "Course not found"
        }), 404

    try:
        result = db.session.execute(
            text("""
                INSERT INTO Assignment
                (course_id, title, description, due_date, max_marks)
                VALUES
                (:course_id, :title, :description, :due_date, :max_marks)
            """),
            {
                "course_id": course_id,
                "title": title,
                "description": description,
                "due_date": due_date,
                "max_marks": max_marks
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment created successfully",
            "assignment_id": result.lastrowid
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to create assignment. Check the due date format."
        }), 400



# FACULTY: VIEW ALL SUBMISSIONS FOR AN ASSIGNMENT
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>/submissions",
    methods=["GET"]
)
def get_assignment_submissions(assignment_id):

    # Check assignment
    assignment = db.session.execute(
        text("""
            SELECT assignment_id, title, course_id, max_marks
            FROM Assignment
            WHERE assignment_id = :assignment_id
        """),
        {"assignment_id": assignment_id}
    ).mappings().first()

    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

    # Fetch all student submissions
    result = db.session.execute(
        text("""
            SELECT
                sub.submission_id,
                sub.student_id,
                s.name AS student_name,
                sub.submission_text,
                sub.file_url,
                sub.submitted_at,
                sub.marks,
                sub.feedback,
                CASE
                    WHEN sub.marks IS NULL THEN 'Pending'
                    ELSE 'Evaluated'
                END AS evaluation_status
            FROM AssignmentSubmission sub
            JOIN Student s
                ON sub.student_id = s.student_id
            WHERE sub.assignment_id = :assignment_id
            ORDER BY sub.submitted_at DESC
        """),
        {"assignment_id": assignment_id}
    ).mappings().all()

    return jsonify({
        "assignment": dict(assignment),
        "total_submissions": len(result),
        "submissions": [
            dict(row) for row in result
        ]
    })



# FACULTY: UPDATE AN ASSIGNMENT
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>",
    methods=["PUT"]
)
def update_assignment(assignment_id):

    data = request.get_json(silent=True) or {}

    title = data.get("title")
    description = data.get("description", "")
    due_date = data.get("due_date")
    max_marks = data.get("max_marks")

    if not title or not due_date or max_marks is None:
        return jsonify({
            "error": "Title, due date and maximum marks are required"
        }), 400

    try:
        max_marks = float(max_marks)

        if not 0 < max_marks <= 100:
            return jsonify({
                "error": "Maximum marks must be between 0 and 100"
            }), 400

    except (ValueError, TypeError):
        return jsonify({
            "error": "Maximum marks must be numeric"
        }), 400

    assignment = db.session.execute(
        text("""
            SELECT assignment_id
            FROM Assignment
            WHERE assignment_id = :id
        """),
        {"id": assignment_id}
    ).first()

    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

    try:
        db.session.execute(
            text("""
                UPDATE Assignment
                SET title = :title,
                    description = :description,
                    due_date = :due_date,
                    max_marks = :max_marks
                WHERE assignment_id = :id
            """),
            {
                "title": title,
                "description": description,
                "due_date": due_date,
                "max_marks": max_marks,
                "id": assignment_id
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment updated successfully"
        })

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to update assignment. Check the due date format."
        }), 400


@assignments_bp.route("/api/assignments/<int:assignment_id>", methods=["DELETE"])
def delete_assignment(assignment_id):
    try:
        # Check whether the assignment exists
        assignment = db.session.execute(
            text("""
                SELECT assignment_id
                FROM Assignment
                WHERE assignment_id = :assignment_id
            """),
            {"assignment_id": assignment_id}
        ).fetchone()

        if not assignment:
            return jsonify({"error": "Assignment not found"}), 404

        # Check whether students have submitted this assignment
        submissions = db.session.execute(
            text("""
                SELECT COUNT(*) AS total
                FROM AssignmentSubmission
                WHERE assignment_id = :assignment_id
            """),
            {"assignment_id": assignment_id}
        ).scalar()

        if submissions > 0:
            return jsonify({
                "error": "Cannot delete assignment because students have submitted it."
            }), 409

        # Delete the assignment
        db.session.execute(
            text("""
                DELETE FROM Assignment
                WHERE assignment_id = :assignment_id
            """),
            {"assignment_id": assignment_id}
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment deleted successfully"
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500
from datetime import datetime
from flask import Blueprint, g, jsonify, request, send_from_directory
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database import db
from utils.auth import require_auth
from utils.file_uploads import (
    delete_uploaded_file,
    resolve_safe_upload_path,
    save_question_file,
    save_submission_file,
)

assignments_bp = Blueprint(
    "assignments",
    __name__
)


def _parse_bool(val, default=False):
    if val is None or val == "":
        return default
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ("1", "true", "yes", "on")


def _verify_faculty_course_access(course_id):
    course = db.session.execute(
        text("""
            SELECT course_id, title, instructor_user_id
            FROM Course
            WHERE course_id = :course_id
        """),
        {"course_id": course_id}
    ).mappings().first()

    if not course:
        return None, (jsonify({"error": "Course not found"}), 404)

    if (
        g.current_user.get("role") == "FACULTY"
        and course["instructor_user_id"] is not None
        and course["instructor_user_id"] != g.current_user.get("user_id")
    ):
        return None, (
            jsonify({"error": "You are not authorized to manage this course."}),
            403,
        )

    return course, None


# GET ALL ASSIGNMENTS FOR A COURSE
@assignments_bp.route(
    "/api/courses/<int:course_id>/assignments",
    methods=["GET"]
)
@require_auth()
def get_course_assignments(course_id):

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

    result = db.session.execute(
        text("""
            SELECT
                a.assignment_id,
                a.course_id,
                a.title,
                a.description,
                a.attachment_url,
                a.due_date,
                a.max_marks,
                a.allow_resubmission,
                a.allow_late_submission,
                a.created_at,
                COUNT(sub.submission_id) AS submission_count
            FROM Assignment a
            LEFT JOIN AssignmentSubmission sub
                ON a.assignment_id = sub.assignment_id
            WHERE a.course_id = :course_id
            GROUP BY
                a.assignment_id, a.course_id, a.title,
                a.description, a.attachment_url, a.due_date,
                a.max_marks, a.allow_resubmission,
                a.allow_late_submission, a.created_at
            ORDER BY a.due_date
        """),
        {"course_id": course_id}
    ).mappings().all()

    return jsonify({
        "course": dict(course),
        "assignments": [dict(row) for row in result]
    })


# DOWNLOAD ASSIGNMENT QUESTION FILE
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>/attachment",
    methods=["GET"]
)
@require_auth()
def download_assignment_attachment(assignment_id):
    assignment = db.session.execute(
        text("""
            SELECT assignment_id, course_id, attachment_url
            FROM Assignment
            WHERE assignment_id = :id
        """),
        {"id": assignment_id}
    ).mappings().first()

    if not assignment or not assignment["attachment_url"]:
        return jsonify({"error": "Attachment not found."}), 404

    if g.current_user.get("role") == "STUDENT":
        enrolled = db.session.execute(
            text("""
                SELECT 1 FROM Enrollment
                WHERE student_id = :sid AND course_id = :cid
            """),
            {
                "sid": g.current_user.get("student_id"),
                "cid": assignment["course_id"],
            }
        ).first()
        if not enrolled:
            return jsonify({
                "error": "You must be enrolled in this course to download its assignment."
            }), 403

    directory, filename = resolve_safe_upload_path(
        assignment["attachment_url"], "assignment_questions"
    )
    if not directory or not filename:
        return jsonify({"error": "Attachment file not found on server."}), 404

    return send_from_directory(directory, filename, as_attachment=True)


# SUBMIT OR RESUBMIT AN ASSIGNMENT
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>/submit",
    methods=["POST"]
)
@require_auth(["STUDENT", "ADMIN"])
def submit_assignment(assignment_id):

    uploaded_file = request.files.get("file")

    if request.content_type and "multipart/form-data" in request.content_type:
        student_id = request.form.get("student_id")
        submission_text = (request.form.get("submission_text") or "").strip()
        file_url = (request.form.get("file_url") or "").strip() or None
    else:
        data = request.get_json(silent=True) or {}
        student_id = data.get("student_id")
        submission_text = (data.get("submission_text") or "").strip()
        file_url = (data.get("file_url") or "").strip() or None

    if g.current_user.get("role") == "STUDENT":
        if student_id and str(g.current_user.get("student_id")) != str(student_id):
            return jsonify({"error": "Students can only submit for themselves."}), 403
        student_id = g.current_user.get("student_id")

    if not student_id or (not submission_text and not uploaded_file):
        return jsonify({
            "error": "Student ID and submission text or file are required"
        }), 400

    assignment = db.session.execute(
        text("""
            SELECT assignment_id, course_id, due_date,
                   allow_resubmission, allow_late_submission
            FROM Assignment
            WHERE assignment_id = :assignment_id
        """),
        {"assignment_id": assignment_id}
    ).mappings().first()

    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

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

    # Enforce deadline unless late submission is allowed
    due_date = assignment["due_date"]
    if due_date and datetime.now() > due_date and not assignment["allow_late_submission"]:
        return jsonify({
            "error": "Submission deadline has passed and late submissions are not allowed."
        }), 403

    existing_sub = db.session.execute(
        text("""
            SELECT submission_id, file_url, original_filename, marks
            FROM AssignmentSubmission
            WHERE assignment_id = :aid AND student_id = :sid
        """),
        {"aid": assignment_id, "sid": student_id}
    ).mappings().first()

    if existing_sub:
        if not assignment["allow_resubmission"]:
            return jsonify({
                "error": "Assignment has already been submitted and resubmission is not enabled."
            }), 409
        if existing_sub["marks"] is not None:
            return jsonify({
                "error": "Cannot resubmit after the assignment has been evaluated."
            }), 409

    saved_file_url = None
    original_filename = existing_sub["original_filename"] if existing_sub else None

    if uploaded_file and uploaded_file.filename:
        try:
            saved_file_url, original_filename = save_submission_file(uploaded_file)
            file_url = saved_file_url
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
    elif existing_sub and not file_url:
        file_url = existing_sub["file_url"]

    try:
        if existing_sub:
            db.session.execute(
                text("""
                    UPDATE AssignmentSubmission
                    SET submission_text = :submission_text,
                        file_url = :file_url,
                        original_filename = :original_filename,
                        submitted_at = NOW()
                    WHERE submission_id = :submission_id
                """),
                {
                    "submission_text": submission_text,
                    "file_url": file_url,
                    "original_filename": original_filename,
                    "submission_id": existing_sub["submission_id"],
                }
            )
            db.session.commit()
            if saved_file_url and existing_sub["file_url"] and existing_sub["file_url"] != saved_file_url:
                delete_uploaded_file(existing_sub["file_url"], "assignments")

            return jsonify({
                "message": "Assignment resubmitted successfully",
                "submission_id": existing_sub["submission_id"],
                "file_url": file_url,
                "original_filename": original_filename,
            }), 200

        result = db.session.execute(
            text("""
                INSERT INTO AssignmentSubmission
                (assignment_id, course_id, student_id,
                 submission_text, file_url, original_filename)
                VALUES
                (:assignment_id, :course_id, :student_id,
                 :submission_text, :file_url, :original_filename)
            """),
            {
                "assignment_id": assignment_id,
                "course_id": assignment["course_id"],
                "student_id": student_id,
                "submission_text": submission_text,
                "file_url": file_url,
                "original_filename": original_filename,
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment submitted successfully",
            "submission_id": result.lastrowid,
            "file_url": file_url,
            "original_filename": original_filename,
        }), 201

    except IntegrityError:
        db.session.rollback()
        if saved_file_url:
            delete_uploaded_file(saved_file_url, "assignments")
        return jsonify({
            "error": "Assignment has already been submitted"
        }), 409

    except Exception:
        db.session.rollback()
        if saved_file_url:
            delete_uploaded_file(saved_file_url, "assignments")
        return jsonify({"error": "Unable to submit assignment."}), 500


# SECURELY DOWNLOAD A STUDENT SUBMISSION FILE
@assignments_bp.route(
    "/api/submissions/<int:submission_id>/download",
    methods=["GET"]
)
@require_auth()
def download_submission_file(submission_id):
    sub = db.session.execute(
        text("""
            SELECT submission_id, course_id, student_id, file_url, original_filename
            FROM AssignmentSubmission
            WHERE submission_id = :id
        """),
        {"id": submission_id}
    ).mappings().first()

    if not sub or not sub["file_url"]:
        return jsonify({"error": "Submission file not found."}), 404

    role = g.current_user.get("role")
    if role == "STUDENT":
        if sub["student_id"] != g.current_user.get("student_id"):
            return jsonify({
                "error": "Access denied. You cannot download another student's submission."
            }), 403
    elif role == "FACULTY":
        _, err = _verify_faculty_course_access(sub["course_id"])
        if err:
            return err

    directory, filename = resolve_safe_upload_path(sub["file_url"], "assignments")
    if not directory or not filename:
        return jsonify({"error": "Submission file not found on server."}), 404

    return send_from_directory(
        directory,
        filename,
        as_attachment=True,
        download_name=sub["original_filename"] or filename,
    )


# FACULTY: EVALUATE AN ASSIGNMENT SUBMISSION
@assignments_bp.route(
    "/api/submissions/<int:submission_id>/evaluate",
    methods=["PUT"]
)
@require_auth(["FACULTY", "ADMIN"])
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

    submission = db.session.execute(
        text("""
            SELECT
                sub.submission_id,
                sub.course_id,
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

    _, err = _verify_faculty_course_access(submission["course_id"])
    if err:
        return err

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


# GET STUDENT ASSIGNMENTS (ALL ENROLLED COURSES + SUBMISSION STATUS)
@assignments_bp.route(
    "/api/students/<int:student_id>/assignments",
    methods=["GET"]
)
@require_auth(["STUDENT", "FACULTY", "ADMIN"])
def get_student_assignments(student_id):
    if (
        g.current_user.get("role") == "STUDENT"
        and g.current_user.get("student_id") != student_id
    ):
        return jsonify({"error": "Access denied."}), 403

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

    result = db.session.execute(
        text("""
            SELECT
                a.assignment_id,
                a.course_id,
                c.title AS course_title,
                a.title AS assignment_title,
                a.description,
                a.attachment_url,
                a.max_marks,
                a.due_date,
                a.allow_resubmission,
                a.allow_late_submission,
                sub.submission_id,
                sub.submission_text,
                sub.file_url,
                sub.original_filename,
                sub.submitted_at,
                sub.marks,
                sub.feedback,
                CASE
                    WHEN sub.submission_id IS NULL THEN 'Not Submitted'
                    WHEN sub.marks IS NULL THEN 'Pending'
                    ELSE 'Evaluated'
                END AS evaluation_status
            FROM Enrollment e
            JOIN Course c
                ON e.course_id = c.course_id
            JOIN Assignment a
                ON a.course_id = e.course_id
            LEFT JOIN AssignmentSubmission sub
                ON sub.assignment_id = a.assignment_id
                AND sub.student_id = e.student_id
            WHERE e.student_id = :student_id
            ORDER BY a.due_date ASC
        """),
        {"student_id": student_id}
    ).mappings().all()

    return jsonify({
        "student": dict(student),
        "assignments": [dict(row) for row in result]
    })


# FACULTY: CREATE A NEW ASSIGNMENT (JSON OR MULTIPART WITH QUESTION FILE)
@assignments_bp.route(
    "/api/assignments",
    methods=["POST"]
)
@require_auth(["FACULTY", "ADMIN"])
def create_assignment():

    uploaded_file = request.files.get("attachment")
    if request.content_type and "multipart/form-data" in request.content_type:
        course_id = request.form.get("course_id")
        title = (request.form.get("title") or "").strip()
        description = (request.form.get("description") or "").strip()
        due_date = (request.form.get("due_date") or "").strip()
        max_marks = request.form.get("max_marks", 100)
        allow_resubmission = _parse_bool(request.form.get("allow_resubmission"), False)
        allow_late_submission = _parse_bool(request.form.get("allow_late_submission"), False)
    else:
        data = request.get_json(silent=True) or {}
        course_id = data.get("course_id")
        title = (data.get("title") or "").strip()
        description = (data.get("description") or "").strip()
        due_date = (data.get("due_date") or "").strip()
        max_marks = data.get("max_marks", 100)
        allow_resubmission = _parse_bool(data.get("allow_resubmission"), False)
        allow_late_submission = _parse_bool(data.get("allow_late_submission"), False)

    if course_id is None or not title or not due_date:
        return jsonify({
            "error": "Course ID, title and due date are required"
        }), 400

    try:
        course_id = int(course_id)
        if course_id <= 0:
            raise ValueError
    except (ValueError, TypeError):
        return jsonify({
            "error": "Course ID must be a positive integer"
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

    _, err = _verify_faculty_course_access(course_id)
    if err:
        return err

    attachment_url = None
    if uploaded_file and uploaded_file.filename:
        try:
            attachment_url, _ = save_question_file(uploaded_file)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    try:
        result = db.session.execute(
            text("""
                INSERT INTO Assignment
                (course_id, title, description, attachment_url,
                 due_date, max_marks, allow_resubmission, allow_late_submission)
                VALUES
                (:course_id, :title, :description, :attachment_url,
                 :due_date, :max_marks, :allow_resubmission, :allow_late_submission)
            """),
            {
                "course_id": course_id,
                "title": title,
                "description": description,
                "attachment_url": attachment_url,
                "due_date": due_date,
                "max_marks": max_marks,
                "allow_resubmission": 1 if allow_resubmission else 0,
                "allow_late_submission": 1 if allow_late_submission else 0,
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Assignment created successfully",
            "assignment_id": result.lastrowid,
            "attachment_url": attachment_url,
        }), 201

    except Exception:
        db.session.rollback()
        if attachment_url:
            delete_uploaded_file(attachment_url, "assignment_questions")
        return jsonify({
            "error": "Unable to create assignment. Check the due date format."
        }), 400


# FACULTY: VIEW ALL SUBMISSIONS FOR AN ASSIGNMENT
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>/submissions",
    methods=["GET"]
)
@require_auth(["FACULTY", "ADMIN"])
def get_assignment_submissions(assignment_id):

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

    _, err = _verify_faculty_course_access(assignment["course_id"])
    if err:
        return err

    result = db.session.execute(
        text("""
            SELECT
                sub.submission_id,
                sub.student_id,
                s.name AS student_name,
                sub.submission_text,
                sub.file_url,
                sub.original_filename,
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
        "submissions": [dict(row) for row in result]
    })


# FACULTY: UPDATE AN ASSIGNMENT (JSON OR MULTIPART WITH OPTIONAL QUESTION FILE)
@assignments_bp.route(
    "/api/assignments/<int:assignment_id>",
    methods=["PUT"]
)
@require_auth(["FACULTY", "ADMIN"])
def update_assignment(assignment_id):

    assignment = db.session.execute(
        text("""
            SELECT assignment_id, course_id, attachment_url,
                   allow_resubmission, allow_late_submission
            FROM Assignment
            WHERE assignment_id = :id
        """),
        {"id": assignment_id}
    ).mappings().first()

    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

    _, err = _verify_faculty_course_access(assignment["course_id"])
    if err:
        return err

    uploaded_file = request.files.get("attachment")
    if request.content_type and "multipart/form-data" in request.content_type:
        title = (request.form.get("title") or "").strip()
        description = (request.form.get("description") or "").strip()
        due_date = (request.form.get("due_date") or "").strip()
        max_marks = request.form.get("max_marks")
        allow_resubmission = _parse_bool(
            request.form.get("allow_resubmission"),
            bool(assignment["allow_resubmission"]),
        )
        allow_late_submission = _parse_bool(
            request.form.get("allow_late_submission"),
            bool(assignment["allow_late_submission"]),
        )
    else:
        data = request.get_json(silent=True) or {}
        title = (data.get("title") or "").strip()
        description = (data.get("description") or "").strip()
        due_date = (data.get("due_date") or "").strip()
        max_marks = data.get("max_marks")
        allow_resubmission = _parse_bool(
            data.get("allow_resubmission"),
            bool(assignment["allow_resubmission"]),
        )
        allow_late_submission = _parse_bool(
            data.get("allow_late_submission"),
            bool(assignment["allow_late_submission"]),
        )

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

    new_attachment_url = assignment["attachment_url"]
    saved_new = None
    if uploaded_file and uploaded_file.filename:
        try:
            saved_new, _ = save_question_file(uploaded_file)
            new_attachment_url = saved_new
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    try:
        db.session.execute(
            text("""
                UPDATE Assignment
                SET title = :title,
                    description = :description,
                    attachment_url = :attachment_url,
                    due_date = :due_date,
                    max_marks = :max_marks,
                    allow_resubmission = :allow_resubmission,
                    allow_late_submission = :allow_late_submission
                WHERE assignment_id = :id
            """),
            {
                "title": title,
                "description": description,
                "attachment_url": new_attachment_url,
                "due_date": due_date,
                "max_marks": max_marks,
                "allow_resubmission": 1 if allow_resubmission else 0,
                "allow_late_submission": 1 if allow_late_submission else 0,
                "id": assignment_id
            }
        )

        db.session.commit()
        if saved_new and assignment["attachment_url"] and assignment["attachment_url"] != saved_new:
            delete_uploaded_file(assignment["attachment_url"], "assignment_questions")

        return jsonify({
            "message": "Assignment updated successfully",
            "attachment_url": new_attachment_url,
        })

    except Exception:
        db.session.rollback()
        if saved_new:
            delete_uploaded_file(saved_new, "assignment_questions")
        return jsonify({
            "error": "Unable to update assignment. Check the due date format."
        }), 400


@assignments_bp.route("/api/assignments/<int:assignment_id>", methods=["DELETE"])
@require_auth(["FACULTY", "ADMIN"])
def delete_assignment(assignment_id):
    try:
        assignment = db.session.execute(
            text("""
                SELECT assignment_id, course_id, attachment_url
                FROM Assignment
                WHERE assignment_id = :assignment_id
            """),
            {"assignment_id": assignment_id}
        ).mappings().first()

        if not assignment:
            return jsonify({"error": "Assignment not found"}), 404

        _, err = _verify_faculty_course_access(assignment["course_id"])
        if err:
            return err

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

        db.session.execute(
            text("""
                DELETE FROM Assignment
                WHERE assignment_id = :assignment_id
            """),
            {"assignment_id": assignment_id}
        )

        db.session.commit()
        if assignment["attachment_url"]:
            delete_uploaded_file(assignment["attachment_url"], "assignment_questions")

        return jsonify({
            "message": "Assignment deleted successfully"
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

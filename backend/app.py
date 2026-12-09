
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from routes.assignments import assignments_bp
from routes.auth import auth_bp
from database import db, init_db
from routes.learning_progress import learning_progress_bp
from routes.course_content import course_content_bp
from utils.auth import require_auth

app = Flask(__name__)
CORS(app)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB upload limit

init_db(app)
app.register_blueprint(auth_bp)
app.register_blueprint(course_content_bp)
app.register_blueprint(learning_progress_bp)
app.register_blueprint(assignments_bp)


@app.errorhandler(413)
def handle_file_too_large(_err):
    return jsonify({"error": "Uploaded file exceeds the 16 MB size limit."}), 413


# HOME
@app.route("/")
def home():
    return jsonify({
        "message": "E-Learning Management System API is running"
    })


# DATABASE HEALTH
@app.route("/api/health")
def health():
    try:
        with db.engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return jsonify({
            "status": "healthy",
            "database": "connected"
        })

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Database connection failed"
        }), 500


# GET ALL STUDENTS
@app.route("/api/students", methods=["GET"])
def get_students():
    result = db.session.execute(
        text("SELECT * FROM Student ORDER BY student_id")
    )

    students = [dict(row._mapping) for row in result]

    return jsonify(students)


# GET ONE STUDENT
@app.route("/api/students/<int:student_id>", methods=["GET"])
def get_student(student_id):
    result = db.session.execute(
        text("SELECT * FROM Student WHERE student_id = :id"),
        {"id": student_id}
    ).mappings().first()

    if not result:
        return jsonify({"error": "Student not found"}), 404

    return jsonify(dict(result))


# ADD STUDENT
@app.route("/api/students", methods=["POST"])
@require_auth(["ADMIN"])
def add_student():
    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = data.get("email")
    dept = data.get("dept")

    if not name or not email or not dept:
        return jsonify({
            "error": "Name, email and department are required"
        }), 400

    try:
        result = db.session.execute(
            text("""
                INSERT INTO Student (name, email, dept)
                VALUES (:name, :email, :dept)
            """),
            {
                "name": name,
                "email": email,
                "dept": dept
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Student added successfully",
            "student_id": result.lastrowid
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Email already exists"
        }), 409


# UPDATE STUDENT
@app.route("/api/students/<int:student_id>", methods=["PUT"])
@require_auth(["ADMIN"])
def update_student(student_id):
    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = data.get("email")
    dept = data.get("dept")

    if not name or not email or not dept:
        return jsonify({
            "error": "Name, email and department are required"
        }), 400

    try:
        result = db.session.execute(
            text("""
                UPDATE Student
                SET name = :name,
                    email = :email,
                    dept = :dept
                WHERE student_id = :id
            """),
            {
                "name": name,
                "email": email,
                "dept": dept,
                "id": student_id
            }
        )

        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": "Student not found"}), 404

        db.session.commit()

        return jsonify({
            "message": "Student updated successfully"
        })

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Email already exists"
        }), 409


# DELETE STUDENT
@app.route("/api/students/<int:student_id>", methods=["DELETE"])
@require_auth(["ADMIN"])
def delete_student(student_id):
    try:
        result = db.session.execute(
            text("DELETE FROM Student WHERE student_id = :id"),
            {"id": student_id}
        )

        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": "Student not found"}), 404

        db.session.commit()

        return jsonify({
            "message": "Student deleted successfully"
        })

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Cannot delete student because related records exist"
        }), 409



# ==========================
# COURSE APIs
# ==========================

# GET ALL COURSES
@app.route("/api/courses", methods=["GET"])
def get_courses():
    result = db.session.execute(
        text("SELECT * FROM Course ORDER BY course_id")
    )

    return jsonify([dict(row._mapping) for row in result])


# GET SINGLE COURSE
@app.route("/api/courses/<int:course_id>", methods=["GET"])
def get_course(course_id):
    result = db.session.execute(
        text("SELECT * FROM Course WHERE course_id = :id"),
        {"id": course_id}
    ).mappings().first()

    if not result:
        return jsonify({"error": "Course not found"}), 404

    return jsonify(dict(result))


# ADD COURSE
@app.route("/api/courses", methods=["POST"])
@require_auth(["ADMIN"])
def add_course():
    data = request.get_json(silent=True) or {}

    title = data.get("title")
    instructor = data.get("instructor_name")
    duration = data.get("duration_weeks")

    if not title or not instructor or duration is None:
        return jsonify({"error": "All course fields are required"}), 400

    if not isinstance(duration, int) or isinstance(duration, bool) or duration <= 0:
        return jsonify({"error": "Duration must be a positive integer"}), 400

    result = db.session.execute(
        text("""
            INSERT INTO Course (title, instructor_name, duration_weeks)
            VALUES (:title, :instructor, :duration)
        """),
        {
            "title": title,
            "instructor": instructor,
            "duration": duration
        }
    )

    db.session.commit()

    return jsonify({
        "message": "Course added successfully",
        "course_id": result.lastrowid
    }), 201


# UPDATE COURSE
@app.route("/api/courses/<int:course_id>", methods=["PUT"])
@require_auth(["ADMIN"])
def update_course(course_id):
    data = request.get_json(silent=True) or {}

    title = data.get("title")
    instructor = data.get("instructor_name")
    duration = data.get("duration_weeks")

    if not title or not instructor or duration is None:
        return jsonify({"error": "All course fields are required"}), 400

    if not isinstance(duration, int) or isinstance(duration, bool) or duration <= 0:
        return jsonify({"error": "Duration must be a positive integer"}), 400

    result = db.session.execute(
        text("""
            UPDATE Course
            SET title = :title,
                instructor_name = :instructor,
                duration_weeks = :duration
            WHERE course_id = :id
        """),
        {
            "title": title,
            "instructor": instructor,
            "duration": duration,
            "id": course_id
        }
    )

    if result.rowcount == 0:
        db.session.rollback()
        return jsonify({"error": "Course not found"}), 404

    db.session.commit()

    return jsonify({"message": "Course updated successfully"})


# DELETE COURSE
@app.route("/api/courses/<int:course_id>", methods=["DELETE"])
@require_auth(["ADMIN"])
def delete_course(course_id):
    try:
        result = db.session.execute(
            text("DELETE FROM Course WHERE course_id = :id"),
            {"id": course_id}
        )

        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": "Course not found"}), 404

        db.session.commit()

        return jsonify({"message": "Course deleted successfully"})

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Cannot delete course because enrollments exist"
        }), 409

# ==========================
# ENROLLMENT APIs
# ==========================

# GET ALL ENROLLMENTS
@app.route("/api/enrollments", methods=["GET"])
def get_enrollments():
    result = db.session.execute(text("""
        SELECT
            e.student_id,
            s.name AS student_name,
            e.course_id,
            c.title AS course_title,
            e.enroll_date,
            e.status
        FROM Enrollment e
        JOIN Student s ON e.student_id = s.student_id
        JOIN Course c ON e.course_id = c.course_id
        ORDER BY e.student_id, e.course_id
    """))

    return jsonify([
        dict(row._mapping) for row in result
    ])


# GET ENROLLMENTS FOR A STUDENT
@app.route("/api/students/<int:student_id>/enrollments", methods=["GET"])
@require_auth(["STUDENT", "FACULTY", "ADMIN"])
def get_student_enrollments(student_id):
    if (
        g.current_user.get("role") == "STUDENT"
        and g.current_user.get("student_id") != student_id
    ):
        return jsonify({"error": "Access denied."}), 403

    result = db.session.execute(text("""
        SELECT
            e.student_id,
            e.course_id,
            c.title AS course_title,
            c.instructor_name,
            c.duration_weeks,
            e.enroll_date,
            e.status
        FROM Enrollment e
        JOIN Course c ON e.course_id = c.course_id
        WHERE e.student_id = :student_id
        ORDER BY e.course_id
    """), {"student_id": student_id})

    return jsonify([dict(row._mapping) for row in result])


# ADD ENROLLMENT
@app.route("/api/enrollments", methods=["POST"])
@require_auth(["ADMIN", "STUDENT"])
def add_enrollment():
    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    course_id = data.get("course_id")
    enroll_date = data.get("enroll_date")
    status = data.get("status", "Active")

    if g.current_user.get("role") == "STUDENT":
        student_id = g.current_user.get("student_id")
        if not enroll_date:
            from datetime import date
            enroll_date = date.today().isoformat()

    if not all([student_id, course_id, enroll_date, status]):
        return jsonify({"error": "All enrollment fields are required"}), 400

    try:
        db.session.execute(text("""
            INSERT INTO Enrollment
            (student_id, course_id, enroll_date, status)
            VALUES (:student_id, :course_id, :enroll_date, :status)
        """), {
            "student_id": student_id,
            "course_id": course_id,
            "enroll_date": enroll_date,
            "status": status
        })

        db.session.commit()

        return jsonify({
            "message": "Enrollment created successfully"
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Student or course does not exist, or enrollment already exists"
        }), 409


# DELETE ENROLLMENT
@app.route("/api/enrollments/<int:student_id>/<int:course_id>",
           methods=["DELETE"])
@require_auth(["ADMIN"])
def delete_enrollment(student_id, course_id):
    try:
        result = db.session.execute(text("""
            DELETE FROM Enrollment
            WHERE student_id = :student_id
            AND course_id = :course_id
        """), {
            "student_id": student_id,
            "course_id": course_id
        })

        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": "Enrollment not found"}), 404

        db.session.commit()

        return jsonify({"message": "Enrollment deleted successfully"})

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Cannot delete enrollment because examination results exist"
        }), 409




# ==========================
# EXAM RESULT APIs
# ==========================

# GET ALL RESULTS
@app.route("/api/results", methods=["GET"])
def get_results():
    result = db.session.execute(text("""
        SELECT
            er.result_id,
            s.name AS student_name,
            c.title AS course_title,
            er.marks
        FROM ExamResult er
        JOIN Student s ON er.student_id = s.student_id
        JOIN Course c ON er.course_id = c.course_id
        ORDER BY er.result_id
    """))

    return jsonify([
        dict(row._mapping) for row in result
    ])


# ADD RESULT
@app.route("/api/results", methods=["POST"])
@require_auth(["ADMIN", "FACULTY"])
def add_result():
    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    course_id = data.get("course_id")
    marks = data.get("marks")

    if student_id is None or course_id is None or marks is None:
        return jsonify({"error": "Student, course and marks are required"}), 400

    try:
        marks = float(marks)

        if not 0 <= marks <= 100:
            return jsonify({"error": "Marks must be between 0 and 100"}), 400

        db.session.execute(text("""
            INSERT INTO ExamResult (student_id, course_id, marks)
            VALUES (:student_id, :course_id, :marks)
        """), {
            "student_id": student_id,
            "course_id": course_id,
            "marks": marks
        })

        db.session.commit()

        return jsonify({"message": "Result added successfully"}), 201

    except ValueError:
        return jsonify({"error": "Marks must be numeric"}), 400

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Student is not enrolled in this course"
        }), 409


# UPDATE RESULT
@app.route("/api/results/<int:result_id>", methods=["PUT"])
@require_auth(["ADMIN", "FACULTY"])
def update_result(result_id):
    data = request.get_json(silent=True) or {}
    marks = data.get("marks")

    if marks is None:
        return jsonify({"error": "Marks are required"}), 400

    try:
        marks = float(marks)

        if not 0 <= marks <= 100:
            return jsonify({"error": "Marks must be between 0 and 100"}), 400

        result = db.session.execute(text("""
            UPDATE ExamResult
            SET marks = :marks
            WHERE result_id = :id
        """), {
            "marks": marks,
            "id": result_id
        })

        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": "Result not found"}), 404

        db.session.commit()

        return jsonify({"message": "Result updated successfully"})

    except ValueError:
        return jsonify({"error": "Marks must be numeric"}), 400


# DELETE RESULT
@app.route("/api/results/<int:result_id>", methods=["DELETE"])
@require_auth(["ADMIN", "FACULTY"])
def delete_result(result_id):
    result = db.session.execute(text("""
        DELETE FROM ExamResult WHERE result_id = :id
    """), {"id": result_id})

    if result.rowcount == 0:
        db.session.rollback()
        return jsonify({"error": "Result not found"}), 404

    db.session.commit()

    return jsonify({"message": "Result deleted successfully"})


# ==========================
# DASHBOARD ANALYTICS
# ==========================

@app.route("/api/dashboard", methods=["GET"])
def dashboard():

    # Total students
    total_students = db.session.execute(
        text("SELECT COUNT(*) FROM Student")
    ).scalar()

    # Total courses
    total_courses = db.session.execute(
        text("SELECT COUNT(*) FROM Course")
    ).scalar()

    # Total enrollments
    total_enrollments = db.session.execute(
        text("SELECT COUNT(*) FROM Enrollment")
    ).scalar()

    # Total examination results
    total_results = db.session.execute(
        text("SELECT COUNT(*) FROM ExamResult")
    ).scalar()

    # Overall average marks
    average_marks = db.session.execute(
        text("SELECT AVG(marks) FROM ExamResult")
    ).scalar()

    # Top performing students
    top_students = db.session.execute(text("""
        SELECT
            s.student_id,
            s.name,
            s.dept,
            ROUND(AVG(er.marks), 2) AS average_marks
        FROM Student s
        JOIN ExamResult er
            ON s.student_id = er.student_id
        GROUP BY s.student_id, s.name, s.dept
        ORDER BY average_marks DESC
        LIMIT 5
    """))

    # Course-wise enrollment count
    course_stats = db.session.execute(text("""
        SELECT
            c.course_id,
            c.title,
            COUNT(e.student_id) AS total_enrollments
        FROM Course c
        LEFT JOIN Enrollment e
            ON c.course_id = e.course_id
        GROUP BY c.course_id, c.title
        ORDER BY total_enrollments DESC
    """))

    # Department-wise student count
    department_stats = db.session.execute(text("""
        SELECT
            dept,
            COUNT(*) AS total_students
        FROM Student
        GROUP BY dept
        ORDER BY total_students DESC
    """))

    return jsonify({
        "summary": {
            "total_students": total_students,
            "total_courses": total_courses,
            "total_enrollments": total_enrollments,
            "total_results": total_results,
            "average_marks": round(float(average_marks or 0), 2)
        },

        "top_students": [
            dict(row._mapping) for row in top_students
        ],

        "course_statistics": [
            dict(row._mapping) for row in course_stats
        ],

        "department_statistics": [
            dict(row._mapping) for row in department_stats
        ]
    })



@app.route("/api/reports/student-rankings", methods=["GET"])
def student_rankings():

    result = db.session.execute(text("""
        SELECT
            s.student_id,
            s.name,
            s.dept,
            ROUND(AVG(er.marks), 2) AS average_marks,

            DENSE_RANK() OVER (
                ORDER BY AVG(er.marks) DESC
            ) AS student_rank

        FROM Student s

        JOIN ExamResult er
            ON s.student_id = er.student_id

        GROUP BY
            s.student_id,
            s.name,
            s.dept

        ORDER BY student_rank
    """))

    return jsonify([
        dict(row._mapping) for row in result
    ])


if __name__ == "__main__":
    app.run(debug=True, port=5000)

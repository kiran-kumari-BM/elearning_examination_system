from flask import Blueprint, g, jsonify, request
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from database import db
from utils.auth import generate_auth_token, require_auth

auth_bp = Blueprint("auth", __name__)

ALLOWED_ROLES = {"STUDENT", "FACULTY", "ADMIN"}


@auth_bp.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "STUDENT").strip().upper()
    dept = (data.get("dept") or "Computer Science").strip()

    if not name or not email or not password:
        return jsonify({"error": "Name, email and password are required."}), 400

    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    if role not in ALLOWED_ROLES:
        return jsonify({"error": "Role must be STUDENT, FACULTY, or ADMIN."}), 400

    try:
        student_id = None
        if role == "STUDENT":
            existing_student = db.session.execute(
                text("SELECT student_id, name FROM Student WHERE LOWER(email) = :email"),
                {"email": email},
            ).mappings().first()

            if existing_student:
                student_id = existing_student["student_id"]
            else:
                stu_res = db.session.execute(
                    text("""
                        INSERT INTO Student (name, email, dept)
                        VALUES (:name, :email, :dept)
                    """),
                    {"name": name, "email": email, "dept": dept},
                )
                student_id = stu_res.lastrowid

        password_hash = generate_password_hash(password)

        res = db.session.execute(
            text("""
                INSERT INTO UserAccount (name, email, password_hash, role, student_id)
                VALUES (:name, :email, :password_hash, :role, :student_id)
            """),
            {
                "name": name,
                "email": email,
                "password_hash": password_hash,
                "role": role,
                "student_id": student_id,
            },
        )
        db.session.commit()

        user_dict = {
            "user_id": res.lastrowid,
            "name": name,
            "email": email,
            "role": role,
            "student_id": student_id,
        }
        token = generate_auth_token(user_dict)

        return jsonify({
            "message": "Account created successfully",
            "token": token,
            "user": user_dict,
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "An account with this email already exists."}), 409

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Unable to register account."}), 500


@auth_bp.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = db.session.execute(
        text("""
            SELECT user_id, name, email, password_hash, role, student_id
            FROM UserAccount
            WHERE LOWER(email) = :email
        """),
        {"email": email},
    ).mappings().first()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password."}), 401

    user_dict = {
        "user_id": user["user_id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "student_id": user["student_id"],
    }
    token = generate_auth_token(user_dict)

    return jsonify({
        "message": "Login successful",
        "token": token,
        "user": user_dict,
    })


@auth_bp.route("/api/auth/me", methods=["GET"])
@require_auth()
def me():
    return jsonify({"user": g.current_user})

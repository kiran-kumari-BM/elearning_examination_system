import os
from flask import Blueprint, jsonify, request, send_from_directory
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database import db
from utils.auth import require_auth
from utils.file_uploads import (
    UPLOAD_ROOT,
    delete_uploaded_file,
    is_valid_http_url,
    is_valid_resource_url,
    save_resource_file,
)

course_content_bp = Blueprint("course_content", __name__)

ALLOWED_RESOURCE_TYPES = {"PDF", "PPT", "DOC", "LINK", "OTHER"}


# ==========================================
# HELPER: CHECK REQUIRED FIELDS
# ==========================================

def missing_fields(data, fields):
    return [
        field for field in fields
        if data.get(field) is None or str(data.get(field)).strip() == ""
    ]


# ==========================================
# GET COMPLETE COURSE CONTENT
# ==========================================

@course_content_bp.route(
    "/api/courses/<int:course_id>/content",
    methods=["GET"]
)
@require_auth()
def get_course_content(course_id):

    course = db.session.execute(
        text("""
            SELECT course_id, title, instructor_name, duration_weeks
            FROM Course
            WHERE course_id = :course_id
        """),
        {"course_id": course_id}
    ).mappings().first()

    if not course:
        return jsonify({"error": "Course not found"}), 404

    modules = db.session.execute(
        text("""
            SELECT module_id, module_title, description, sequence_no
            FROM CourseModule
            WHERE course_id = :course_id
            ORDER BY sequence_no
        """),
        {"course_id": course_id}
    ).mappings().all()

    module_list = []

    for module in modules:

        lessons = db.session.execute(
            text("""
                SELECT lesson_id, lesson_title, description,
                       video_url, duration_minutes, sequence_no
                FROM Lesson
                WHERE module_id = :module_id
                ORDER BY sequence_no
            """),
            {"module_id": module["module_id"]}
        ).mappings().all()

        lesson_list = []

        for lesson in lessons:

            resources = db.session.execute(
                text("""
                    SELECT resource_id, resource_title,
                           resource_type, resource_url, uploaded_at
                    FROM LearningResource
                    WHERE lesson_id = :lesson_id
                    ORDER BY resource_id
                """),
                {"lesson_id": lesson["lesson_id"]}
            ).mappings().all()

            lesson_data = dict(lesson)
            lesson_data["resources"] = [
                dict(resource) for resource in resources
            ]

            lesson_list.append(lesson_data)

        module_data = dict(module)
        module_data["lessons"] = lesson_list

        module_list.append(module_data)

    return jsonify({
        "course": dict(course),
        "modules": module_list
    })


# ==========================================
# CREATE MODULE
# ==========================================

@course_content_bp.route(
    "/api/courses/<int:course_id>/modules",
    methods=["POST"]
)
@require_auth(["FACULTY", "ADMIN"])
def create_module(course_id):

    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["module_title"]):
        return jsonify({
            "error": "Module title is required."
        }), 400

    try:
        course = db.session.execute(
            text("SELECT course_id FROM Course WHERE course_id = :id"),
            {"id": course_id}
        ).first()

        if not course:
            return jsonify({"error": "Course not found"}), 404

        sequence_no = data.get("sequence_no")

        if sequence_no is None or str(sequence_no).strip() == "":
            sequence_no = db.session.execute(
                text("""
                    SELECT COALESCE(MAX(sequence_no), 0) + 1
                    FROM CourseModule
                    WHERE course_id = :course_id
                """),
                {"course_id": course_id}
            ).scalar()

        sequence_no = int(sequence_no)

        if sequence_no < 1:
            return jsonify({
                "error": "Sequence number must be positive."
            }), 400

        result = db.session.execute(
            text("""
                INSERT INTO CourseModule
                (course_id, module_title, description, sequence_no)
                VALUES
                (:course_id, :title, :description, :sequence_no)
            """),
            {
                "course_id": course_id,
                "title": data["module_title"].strip(),
                "description": data.get("description"),
                "sequence_no": sequence_no
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Module created successfully",
            "module_id": result.lastrowid
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "A module with this sequence number already exists."
        }), 409

    except (ValueError, TypeError):
        db.session.rollback()
        return jsonify({
            "error": "Invalid sequence number."
        }), 400

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to create module."
        }), 500


# ==========================================
# UPDATE MODULE
# ==========================================

@course_content_bp.route(
    "/api/modules/<int:module_id>",
    methods=["PUT"]
)
@require_auth(["FACULTY", "ADMIN"])
def update_module(module_id):

    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["module_title"]):
        return jsonify({
            "error": "Module title is required."
        }), 400

    try:
        existing = db.session.execute(
            text("""
                SELECT module_id, description, sequence_no
                FROM CourseModule
                WHERE module_id = :id
            """),
            {"id": module_id}
        ).mappings().first()

        if not existing:
            return jsonify({"error": "Module not found"}), 404

        raw_seq = data.get("sequence_no")
        if raw_seq is None or str(raw_seq).strip() == "":
            sequence_no = existing["sequence_no"]
        else:
            sequence_no = int(raw_seq)

        if sequence_no < 1:
            return jsonify({
                "error": "Sequence number must be positive."
            }), 400

        description = (
            data.get("description")
            if "description" in data
            else existing["description"]
        )

        db.session.execute(
            text("""
                UPDATE CourseModule
                SET module_title = :title,
                    description = :description,
                    sequence_no = :sequence_no
                WHERE module_id = :module_id
            """),
            {
                "module_id": module_id,
                "title": data["module_title"].strip(),
                "description": description,
                "sequence_no": sequence_no
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Module updated successfully"
        })

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "This module sequence number is already in use."
        }), 409

    except (ValueError, TypeError):
        db.session.rollback()
        return jsonify({
            "error": "Invalid sequence number."
        }), 400

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to update module."
        }), 500


# ==========================================
# DELETE MODULE
# ==========================================

@course_content_bp.route(
    "/api/modules/<int:module_id>",
    methods=["DELETE"]
)
@require_auth(["FACULTY", "ADMIN"])
def delete_module(module_id):

    try:
        result = db.session.execute(
            text("""
                DELETE FROM CourseModule
                WHERE module_id = :id
            """),
            {"id": module_id}
        )

        if result.rowcount == 0:
            return jsonify({"error": "Module not found"}), 404

        db.session.commit()

        return jsonify({
            "message": "Module and its associated lessons deleted successfully"
        })

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to delete module."
        }), 500


# ==========================================
# CREATE LESSON
# ==========================================

@course_content_bp.route(
    "/api/modules/<int:module_id>/lessons",
    methods=["POST"]
)
@require_auth(["FACULTY", "ADMIN"])
def create_lesson(module_id):

    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["lesson_title"]):
        return jsonify({
            "error": "Lesson title is required."
        }), 400

    try:
        module = db.session.execute(
            text("""
                SELECT module_id FROM CourseModule
                WHERE module_id = :id
            """),
            {"id": module_id}
        ).first()

        if not module:
            return jsonify({"error": "Module not found"}), 404

        sequence_no = data.get("sequence_no")
        if sequence_no is None or str(sequence_no).strip() == "":
            sequence_no = db.session.execute(
                text("""
                    SELECT COALESCE(MAX(sequence_no), 0) + 1
                    FROM Lesson
                    WHERE module_id = :module_id
                """),
                {"module_id": module_id}
            ).scalar()

        sequence_no = int(sequence_no)

        raw_duration = data.get("duration_minutes")
        duration = (
            0
            if raw_duration is None or str(raw_duration).strip() == ""
            else int(raw_duration)
        )

        if sequence_no < 1 or duration < 0:
            return jsonify({
                "error": "Sequence must be positive and duration cannot be negative."
            }), 400

        video_url = (data.get("video_url") or "").strip() or None
        if video_url and not is_valid_http_url(video_url):
            return jsonify({
                "error": "Video URL must start with http:// or https://."
            }), 400

        result = db.session.execute(
            text("""
                INSERT INTO Lesson
                (
                    module_id, lesson_title, description,
                    video_url, duration_minutes, sequence_no
                )
                VALUES
                (
                    :module_id, :title, :description,
                    :video_url, :duration, :sequence_no
                )
            """),
            {
                "module_id": module_id,
                "title": data["lesson_title"].strip(),
                "description": data.get("description"),
                "video_url": video_url,
                "duration": duration,
                "sequence_no": sequence_no
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Lesson created successfully",
            "lesson_id": result.lastrowid
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "A lesson with this sequence number already exists."
        }), 409

    except (ValueError, TypeError):
        db.session.rollback()
        return jsonify({
            "error": "Invalid duration or sequence number."
        }), 400

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to create lesson."
        }), 500


# ==========================================
# UPDATE LESSON
# ==========================================

@course_content_bp.route(
    "/api/lessons/<int:lesson_id>",
    methods=["PUT"]
)
@require_auth(["FACULTY", "ADMIN"])
def update_lesson(lesson_id):

    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["lesson_title"]):
        return jsonify({
            "error": "Lesson title is required."
        }), 400

    try:
        existing = db.session.execute(
            text("""
                SELECT lesson_id, description, video_url,
                       duration_minutes, sequence_no
                FROM Lesson
                WHERE lesson_id = :id
            """),
            {"id": lesson_id}
        ).mappings().first()

        if not existing:
            return jsonify({"error": "Lesson not found"}), 404

        raw_duration = data.get("duration_minutes")
        if raw_duration is None or str(raw_duration).strip() == "":
            duration = existing["duration_minutes"] or 0
        else:
            duration = int(raw_duration)

        raw_seq = data.get("sequence_no")
        if raw_seq is None or str(raw_seq).strip() == "":
            sequence_no = existing["sequence_no"]
        else:
            sequence_no = int(raw_seq)

        if duration < 0 or sequence_no < 1:
            return jsonify({
                "error": "Invalid duration or sequence number."
            }), 400

        if "video_url" in data:
            video_url = (data.get("video_url") or "").strip() or None
        else:
            video_url = existing["video_url"]

        if video_url and not is_valid_http_url(video_url):
            return jsonify({
                "error": "Video URL must start with http:// or https://."
            }), 400

        description = (
            data.get("description")
            if "description" in data
            else existing["description"]
        )

        db.session.execute(
            text("""
                UPDATE Lesson
                SET lesson_title = :title,
                    description = :description,
                    video_url = :video_url,
                    duration_minutes = :duration,
                    sequence_no = :sequence_no
                WHERE lesson_id = :lesson_id
            """),
            {
                "lesson_id": lesson_id,
                "title": data["lesson_title"].strip(),
                "description": description,
                "video_url": video_url,
                "duration": duration,
                "sequence_no": sequence_no
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Lesson updated successfully"
        })

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "This lesson sequence number is already in use."
        }), 409

    except (ValueError, TypeError):
        db.session.rollback()
        return jsonify({
            "error": "Invalid duration or sequence number."
        }), 400

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to update lesson."
        }), 500


# ==========================================
# DELETE LESSON
# ==========================================

@course_content_bp.route(
    "/api/lessons/<int:lesson_id>",
    methods=["DELETE"]
)
@require_auth(["FACULTY", "ADMIN"])
def delete_lesson(lesson_id):

    try:
        result = db.session.execute(
            text("""
                DELETE FROM Lesson
                WHERE lesson_id = :id
            """),
            {"id": lesson_id}
        )

        if result.rowcount == 0:
            return jsonify({"error": "Lesson not found"}), 404

        db.session.commit()

        return jsonify({
            "message": "Lesson and associated resources deleted successfully"
        })

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to delete lesson."
        }), 500


# ==========================================
# ADD LEARNING RESOURCE (JSON URL OR FILE UPLOAD)
# ==========================================

@course_content_bp.route(
    "/api/lessons/<int:lesson_id>/resources",
    methods=["POST"]
)
@require_auth(["FACULTY", "ADMIN"])
def create_resource(lesson_id):

    lesson = db.session.execute(
        text("""
            SELECT lesson_id FROM Lesson
            WHERE lesson_id = :id
        """),
        {"id": lesson_id}
    ).first()

    if not lesson:
        return jsonify({"error": "Lesson not found"}), 404

    uploaded_file = request.files.get("file")

    if uploaded_file and uploaded_file.filename:
        resource_title = (request.form.get("resource_title") or "").strip()
        requested_type = (request.form.get("resource_type") or "").strip() or None

        if not resource_title:
            return jsonify({
                "error": "Resource title is required."
            }), 400

        try:
            resource_url, resource_type = save_resource_file(
                uploaded_file, requested_type
            )
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

        try:
            result = db.session.execute(
                text("""
                    INSERT INTO LearningResource
                    (
                        lesson_id, resource_title,
                        resource_type, resource_url
                    )
                    VALUES
                    (
                        :lesson_id, :title, :type, :url
                    )
                """),
                {
                    "lesson_id": lesson_id,
                    "title": resource_title,
                    "type": resource_type,
                    "url": resource_url,
                }
            )
            db.session.commit()

            return jsonify({
                "message": "Learning resource uploaded successfully",
                "resource_id": result.lastrowid,
                "resource_type": resource_type,
                "resource_url": resource_url,
            }), 201
        except Exception:
            db.session.rollback()
            delete_uploaded_file(resource_url, "resources")
            return jsonify({
                "error": "Unable to save uploaded learning resource."
            }), 500

    # JSON / URL-based resource
    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["resource_title", "resource_type", "resource_url"]):
        return jsonify({
            "error": "Resource title, type and URL are required."
        }), 400

    resource_type = str(data["resource_type"]).strip().upper()
    if resource_type not in ALLOWED_RESOURCE_TYPES:
        return jsonify({
            "error": "Invalid resource type."
        }), 400

    resource_url = str(data["resource_url"]).strip()
    if not is_valid_resource_url(resource_url):
        return jsonify({
            "error": "Resource URL must be a valid http:// or https:// URL."
        }), 400

    try:
        result = db.session.execute(
            text("""
                INSERT INTO LearningResource
                (
                    lesson_id, resource_title,
                    resource_type, resource_url
                )
                VALUES
                (
                    :lesson_id, :title, :type, :url
                )
            """),
            {
                "lesson_id": lesson_id,
                "title": data["resource_title"].strip(),
                "type": resource_type,
                "url": resource_url
            }
        )

        db.session.commit()

        return jsonify({
            "message": "Learning resource added successfully",
            "resource_id": result.lastrowid
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to add learning resource."
        }), 500


# ==========================================
# UPDATE LEARNING RESOURCE
# ==========================================

@course_content_bp.route(
    "/api/resources/<int:resource_id>",
    methods=["PUT"]
)
@require_auth(["FACULTY", "ADMIN"])
def update_resource(resource_id):

    existing = db.session.execute(
        text("""
            SELECT resource_id, resource_title, resource_type, resource_url
            FROM LearningResource
            WHERE resource_id = :id
        """),
        {"id": resource_id}
    ).mappings().first()

    if not existing:
        return jsonify({"error": "Resource not found"}), 404

    uploaded_file = request.files.get("file")

    if uploaded_file and uploaded_file.filename:
        resource_title = (
            request.form.get("resource_title") or existing["resource_title"]
        ).strip()
        requested_type = (request.form.get("resource_type") or "").strip() or None

        if not resource_title:
            return jsonify({"error": "Resource title is required."}), 400

        try:
            new_url, new_type = save_resource_file(uploaded_file, requested_type)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

        try:
            db.session.execute(
                text("""
                    UPDATE LearningResource
                    SET resource_title = :title,
                        resource_type = :type,
                        resource_url = :url
                    WHERE resource_id = :id
                """),
                {
                    "id": resource_id,
                    "title": resource_title,
                    "type": new_type,
                    "url": new_url,
                }
            )
            db.session.commit()
            delete_uploaded_file(existing["resource_url"], "resources")
            return jsonify({
                "message": "Learning resource updated successfully",
                "resource_type": new_type,
                "resource_url": new_url,
            })
        except Exception:
            db.session.rollback()
            delete_uploaded_file(new_url, "resources")
            return jsonify({"error": "Unable to update learning resource."}), 500

    data = request.get_json(silent=True) or {}

    if missing_fields(data, ["resource_title", "resource_type", "resource_url"]):
        return jsonify({
            "error": "Resource title, type and URL are required."
        }), 400

    resource_type = str(data["resource_type"]).strip().upper()
    if resource_type not in ALLOWED_RESOURCE_TYPES:
        return jsonify({"error": "Invalid resource type."}), 400

    resource_url = str(data["resource_url"]).strip()
    if not is_valid_resource_url(resource_url):
        return jsonify({
            "error": "Resource URL must be a valid http:// or https:// URL."
        }), 400

    try:
        db.session.execute(
            text("""
                UPDATE LearningResource
                SET resource_title = :title,
                    resource_type = :type,
                    resource_url = :url
                WHERE resource_id = :id
            """),
            {
                "id": resource_id,
                "title": data["resource_title"].strip(),
                "type": resource_type,
                "url": resource_url,
            }
        )
        db.session.commit()

        if existing["resource_url"] != resource_url:
            delete_uploaded_file(existing["resource_url"], "resources")

        return jsonify({
            "message": "Learning resource updated successfully"
        })
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Unable to update learning resource."}), 500


# ==========================================
# DELETE LEARNING RESOURCE
# ==========================================

@course_content_bp.route(
    "/api/resources/<int:resource_id>",
    methods=["DELETE"]
)
@require_auth(["FACULTY", "ADMIN"])
def delete_resource(resource_id):

    try:
        existing = db.session.execute(
            text("""
                SELECT resource_url FROM LearningResource
                WHERE resource_id = :id
            """),
            {"id": resource_id}
        ).mappings().first()

        if not existing:
            return jsonify({"error": "Resource not found"}), 404

        db.session.execute(
            text("""
                DELETE FROM LearningResource
                WHERE resource_id = :id
            """),
            {"id": resource_id}
        )

        db.session.commit()
        delete_uploaded_file(existing["resource_url"], "resources")

        return jsonify({
            "message": "Learning resource deleted successfully"
        })

    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Unable to delete learning resource."
        }), 500


# ==========================================
# SERVE UPLOADED FILES SECURELY
# ==========================================

@course_content_bp.route(
    "/api/uploads/<category>/<filename>",
    methods=["GET"]
)
def serve_uploaded_file(category, filename):
    if category != "resources":
        return jsonify({"error": "Use the authorized download endpoint for this resource."}), 403

    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return jsonify({"error": "Invalid filename."}), 400

    category_dir = os.path.abspath(os.path.join(UPLOAD_ROOT, category))
    target_path = os.path.abspath(os.path.join(category_dir, filename))

    if os.path.commonpath([category_dir, target_path]) != category_dir:
        return jsonify({"error": "Access denied."}), 403

    if not os.path.isfile(target_path):
        return jsonify({"error": "File not found."}), 404

    as_attachment = request.args.get("download") == "1"
    return send_from_directory(category_dir, filename, as_attachment=as_attachment)

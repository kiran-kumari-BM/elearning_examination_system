
from flask import Blueprint, jsonify
from sqlalchemy import text

from database import db

course_content_bp = Blueprint(
    "course_content",
    __name__
)


@course_content_bp.route(
    "/api/courses/<int:course_id>/content",
    methods=["GET"]
)
def get_course_content(course_id):

    # Step 1: Fetch course details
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

    # Step 2: Fetch all modules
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

    # Step 3: Fetch lessons and resources for each module
    for module in modules:

        lessons = db.session.execute(
            text("""
                SELECT
                    lesson_id,
                    lesson_title,
                    description,
                    video_url,
                    duration_minutes,
                    sequence_no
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
                    SELECT
                        resource_id,
                        resource_title,
                        resource_type,
                        resource_url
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

    # Step 4: Return complete course content
    return jsonify({
        "course": dict(course),
        "modules": module_list
    })

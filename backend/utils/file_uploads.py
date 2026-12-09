import os
import uuid
from urllib.parse import urlparse
from werkzeug.utils import secure_filename

UPLOAD_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads")
)

RESOURCE_TYPE_RULES = {
    "PDF": {
        "extensions": {".pdf"},
        "mimetypes": {"application/pdf"},
    },
    "PPT": {
        "extensions": {".ppt", ".pptx"},
        "mimetypes": {
            "application/vnd.ms-powerpoint",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        },
    },
    "DOC": {
        "extensions": {".doc", ".docx"},
        "mimetypes": {
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
    },
}

ASSIGNMENT_ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx", ".txt", ".zip", ".py"}
ASSIGNMENT_ALLOWED_MIMETYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "text/x-python",
    "application/zip",
    "application/x-zip-compressed",
    "application/octet-stream",
}

QUESTION_ALLOWED_EXTENSIONS = {
    ".pdf",
    ".doc",
    ".docx",
    ".txt",
    ".zip",
    ".ppt",
    ".pptx",
}
QUESTION_ALLOWED_MIMETYPES = ASSIGNMENT_ALLOWED_MIMETYPES | {
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}


def is_valid_http_url(url: str) -> bool:
    if not url or not isinstance(url, str):
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def is_valid_resource_url(url: str) -> bool:
    if not url or not isinstance(url, str):
        return False
    cleaned = url.strip()
    if cleaned.startswith("/api/uploads/resources/"):
        return True
    return is_valid_http_url(cleaned)


def infer_resource_type_from_ext(ext: str):
    ext = ext.lower()
    for r_type, rules in RESOURCE_TYPE_RULES.items():
        if ext in rules["extensions"]:
            return r_type
    return None


def save_resource_file(file_storage, requested_type=None):
    """Validate and save a learning resource file (PDF, PPT, DOC)."""
    if not file_storage or not file_storage.filename:
        raise ValueError("No file provided.")

    original_name = file_storage.filename
    _, ext = os.path.splitext(original_name)
    ext = ext.lower()

    inferred_type = infer_resource_type_from_ext(ext)
    if not inferred_type:
        raise ValueError(
            "Unsupported file extension. Allowed: .pdf, .ppt, .pptx, .doc, .docx."
        )

    final_type = (requested_type or inferred_type).upper()
    if final_type not in RESOURCE_TYPE_RULES:
        raise ValueError(
            "Uploaded files must have resource type PDF, PPT, or DOC."
        )

    if ext not in RESOURCE_TYPE_RULES[final_type]["extensions"]:
        raise ValueError(
            f"File extension '{ext}' does not match selected type '{final_type}'."
        )

    mimetype = (file_storage.mimetype or "").lower()
    allowed_mimes = RESOURCE_TYPE_RULES[final_type]["mimetypes"] | {
        "application/octet-stream"
    }
    if mimetype and mimetype not in allowed_mimes:
        raise ValueError(f"Unsupported MIME type '{mimetype}' for {final_type}.")

    return _write_safe_file(file_storage, "resources", ext), final_type


def save_assignment_file(file_storage):
    """Validate and save a student assignment submission file."""
    url, _ = save_submission_file(file_storage)
    return url


def save_submission_file(file_storage):
    """Validate and save a student submission file, returning (url, original_name)."""
    if not file_storage or not file_storage.filename:
        raise ValueError("No file provided.")

    original_name = os.path.basename(file_storage.filename)
    _, ext = os.path.splitext(original_name)
    ext = ext.lower()

    if ext not in ASSIGNMENT_ALLOWED_EXTENSIONS:
        raise ValueError(
            "Unsupported file extension. Allowed: .pdf, .doc, .docx, .txt, .zip, .py."
        )

    mimetype = (file_storage.mimetype or "").lower()
    if mimetype and mimetype not in ASSIGNMENT_ALLOWED_MIMETYPES:
        raise ValueError(f"Unsupported file MIME type '{mimetype}'.")

    return _write_safe_file(file_storage, "assignments", ext), original_name


def save_question_file(file_storage):
    """Validate and save a faculty assignment question file, returning (url, original_name)."""
    if not file_storage or not file_storage.filename:
        raise ValueError("No file provided.")

    original_name = os.path.basename(file_storage.filename)
    _, ext = os.path.splitext(original_name)
    ext = ext.lower()

    if ext not in QUESTION_ALLOWED_EXTENSIONS:
        raise ValueError(
            "Unsupported file extension. Allowed: .pdf, .doc, .docx, .ppt, .pptx, .txt, .zip."
        )

    mimetype = (file_storage.mimetype or "").lower()
    if mimetype and mimetype not in QUESTION_ALLOWED_MIMETYPES:
        raise ValueError(f"Unsupported file MIME type '{mimetype}'.")

    return _write_safe_file(file_storage, "assignment_questions", ext), original_name


def resolve_safe_upload_path(file_url: str, category: str):
    """Resolve a stored /api/uploads/<category>/<filename> URL to (dir, filename) safely."""
    prefix = f"/api/uploads/{category}/"
    if not file_url or not file_url.startswith(prefix):
        return None, None
    filename = file_url[len(prefix):]
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return None, None
    category_dir = os.path.abspath(os.path.join(UPLOAD_ROOT, category))
    target_path = os.path.abspath(os.path.join(category_dir, filename))
    if os.path.commonpath([category_dir, target_path]) != category_dir:
        return None, None
    if not os.path.isfile(target_path):
        return None, None
    return category_dir, filename


def _write_safe_file(file_storage, category: str, ext: str) -> str:
    category_dir = os.path.abspath(os.path.join(UPLOAD_ROOT, category))
    os.makedirs(category_dir, exist_ok=True)

    safe_base = secure_filename(file_storage.filename)
    if not safe_base:
        safe_base = f"upload{ext}"
    unique_name = f"{uuid.uuid4().hex[:12]}_{safe_base}"

    target_path = os.path.abspath(os.path.join(category_dir, unique_name))
    if os.path.commonpath([category_dir, target_path]) != category_dir:
        raise ValueError("Invalid file path.")

    file_storage.save(target_path)
    return f"/api/uploads/{category}/{unique_name}"


def delete_uploaded_file(file_url: str, category: str) -> None:
    prefix = f"/api/uploads/{category}/"
    if not file_url or not file_url.startswith(prefix):
        return
    filename = file_url[len(prefix):]
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return

    category_dir = os.path.abspath(os.path.join(UPLOAD_ROOT, category))
    target_path = os.path.abspath(os.path.join(category_dir, filename))
    if os.path.commonpath([category_dir, target_path]) != category_dir:
        return
    if os.path.isfile(target_path):
        try:
            os.remove(target_path)
        except OSError:
            pass

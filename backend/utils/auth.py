import os
from functools import wraps
from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

TOKEN_SALT = "edumanage-auth-v1"
TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24  # 24 hours


def _get_serializer():
    secret = os.getenv("SECRET_KEY")
    if not secret:
        raise RuntimeError("SECRET_KEY environment variable is not configured.")
    return URLSafeTimedSerializer(secret_key=secret, salt=TOKEN_SALT)


def generate_auth_token(user_dict: dict) -> str:
    serializer = _get_serializer()
    payload = {
        "user_id": user_dict["user_id"],
        "name": user_dict["name"],
        "email": user_dict["email"],
        "role": user_dict["role"],
        "student_id": user_dict.get("student_id"),
    }
    return serializer.dumps(payload)


def verify_auth_token(token: str) -> dict:
    serializer = _get_serializer()
    return serializer.loads(token, max_age=TOKEN_MAX_AGE_SECONDS)


def get_bearer_token():
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    return auth_header[7:].strip() or None


def require_auth(roles=None):
    """Protect an endpoint with bearer token auth and optional role allowlist."""
    allowed_roles = set(roles) if roles else None

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token = get_bearer_token()
            if not token:
                return jsonify({"error": "Authentication required."}), 401

            try:
                user = verify_auth_token(token)
            except SignatureExpired:
                return jsonify({"error": "Session expired. Please log in again."}), 401
            except BadSignature:
                return jsonify({"error": "Invalid authentication token."}), 401

            if allowed_roles and user.get("role") not in allowed_roles:
                return jsonify({
                    "error": "Access denied. Insufficient permissions for this action."
                }), 403

            g.current_user = user
            return fn(*args, **kwargs)

        return wrapper

    return decorator

import hmac

import bcrypt
from fastapi import Request

BCRYPT_LOG_ROUNDS = 13  # Config.BCRYPT_LOG_ROUNDS of the original


async def body_bytes(request: Request) -> bytes:
    return await request.body()


def hash_password(password: str) -> bytes:
    """Flask-Bcrypt generate_password_hash."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(BCRYPT_LOG_ROUNDS, b"2b"))


def check_password(stored, password: str) -> bool:
    """Flask-Bcrypt check_password_hash: raises for a NULL or malformed stored hash (a 500, as in the original)."""
    return hmac.compare_digest(bcrypt.hashpw(password.encode("utf-8"), stored), stored)

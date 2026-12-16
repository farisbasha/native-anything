"""Environment configuration. Django: config/settings.py plus the variables jwt-ninja reads."""

import os

env = os.environ

PORT = int(env.get("PORT", "8000"))
# Django: DATABASE_URL (the PostgreSQL form)
DATABASE_URL = env.get("DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:5432/conduit")
# jwt-ninja signs with the Django SECRET_KEY (HS256). Set JWT_SECRET to it to keep issued tokens valid.
JWT_SECRET = env.get("JWT_SECRET", "")
# jwt-ninja JWT_ACCESS_TOKEN_EXPIRE_SECONDS (its default is 300)
JWT_ACCESS_SECONDS = int(env.get("JWT_ACCESS_TOKEN_EXPIRE_SECONDS", "300"))
# jwt-ninja JWT_SESSION_EXPIRE_SECONDS (its default is 365 * 3600)
JWT_SESSION_SECONDS = int(env.get("JWT_SESSION_EXPIRE_SECONDS", str(365 * 3600)))
# Django PBKDF2PasswordHasher iterations for Django 5.2
PBKDF2_ITERATIONS = int(env.get("PBKDF2_ITERATIONS", "1000000"))
MAIL_HOST = env.get("MAIL_HOST", "127.0.0.1")
MAIL_PORT = int(env.get("MAIL_PORT", "25"))
MAIL_FROM = env.get("MAIL_FROM", "Conduit <conduit@example.test>")
WEBHOOK_URL = env.get("WEBHOOK_URL", "")

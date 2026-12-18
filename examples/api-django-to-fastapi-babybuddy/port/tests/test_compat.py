"""Values made by Django 5.2.17 (the original's environment) that the port must read or reproduce. No database needed:

    cd examples/api-django-to-fastapi-babybuddy/port && SECRET_KEY=rwa-test-secret python -m pytest tests
    (or: python -m unittest discover tests)
"""

import datetime
import os
import unittest

os.environ.setdefault("SECRET_KEY", "rwa-test-secret")

from app import compat  # noqa: E402

# django.core.signing.dumps(..., salt="django.contrib.sessions.SessionStore", compress=True), SECRET_KEY=rwa-test-secret
DJANGO_SESSION = (
    ".eJyrVopPLC3JiC8tTi2Kz0xRslIyVNJBFktKTM5OzQNJpGQl5qXn6yXn55UUZSbpgZToQWWL9XzzU1JznKBqdZSygerLSAZKtQDOOTeS"
    ":1xeGLJ:Hxc48fitbqCPFKSu8PORXN2z1MdA_B0dGVaOmW6gYCU"
)
# django.contrib.auth.hashers.make_password("admin")
DJANGO_HASH = "pbkdf2_sha256$1000000$8G4OoQLCRjmXOvcbapGHE7$1GhxRN4exSJ9z5vxFAldIddi2EK0GnZETEfqta7z3Q4="
# django.middleware.csrf._mask_cipher_secret(SECRET)
SECRET = "rwaCsrfSecret0123456789abcdefghi"
MASKED = "gtkH0tXeMBpDL4XaHKyU8ReJ7IcPIG6TxPk9iK2WQDGH4UO2AEtQ5PdJ8KfTNMd1"


class Compat(unittest.TestCase):
    def test_reads_a_session_django_wrote(self):
        data = compat.signing_loads(DJANGO_SESSION, "django.contrib.sessions.SessionStore")
        self.assertEqual(data["_auth_user_id"], "1")
        self.assertEqual(data["k"], "v" * 50)

    def test_session_round_trip_and_tamper(self):
        signed = compat.signing_dumps({"a": 1}, "django.contrib.sessions.SessionStore", compress=True)
        self.assertEqual(compat.signing_loads(signed, "django.contrib.sessions.SessionStore"), {"a": 1})
        with self.assertRaises(compat.BadSignature):
            compat.signing_loads(signed[:-1] + ("A" if signed[-1] != "A" else "B"), "django.contrib.sessions.SessionStore")

    def test_checks_a_django_password_hash(self):
        self.assertTrue(compat.check_password("admin", DJANGO_HASH))
        self.assertFalse(compat.check_password("Admin", DJANGO_HASH))
        self.assertTrue(compat.check_password("x", compat.make_password("x")))
        self.assertFalse(compat.check_password("x", compat.make_password(None)))

    def test_csrf_masked_token(self):
        self.assertEqual(compat.unmask_cipher_token(MASKED), SECRET)
        self.assertTrue(compat.does_token_match(MASKED, SECRET))
        self.assertTrue(compat.does_token_match(SECRET, SECRET))

    def test_slugify_like_django(self):
        self.assertEqual(compat.slugify("Zoë Ünal", allow_unicode=True), "zoë-ünal")
        self.assertEqual(compat.slugify("Doctor visit!"), "doctor-visit")
        self.assertEqual(compat.slugify("Ünal ß"), "unal")

    def test_duration_string_like_django(self):
        d = datetime.timedelta(days=1, seconds=3661, microseconds=5)
        self.assertEqual(compat.duration_string(d), "1 01:01:01.000005")
        self.assertEqual(compat.parse_duration("1 01:01:01.000005"), d)

    def test_parse_datetime_takes_a_bare_date(self):
        self.assertEqual(compat.parse_datetime("2026-06-12"), datetime.datetime(2026, 6, 12))


if __name__ == "__main__":
    unittest.main()

"""Unit tests that need no database: `python -m unittest discover -s tests` from the port folder (after pip install)."""

import os
import unittest

os.environ.setdefault("JWT_SECRET", "django-insecure-2jr-1j1%i(%pqej_8_ujp9l2n1vl%^i9y390o^n&nj_(z8!+ke")

import jwt  # noqa: E402

from app import config  # noqa: E402
from app.errors import Reply, resource_from_path  # noqa: E402
from app.ninja_compat import parse_body  # noqa: E402
from app.routes.articles import window  # noqa: E402
from app.schemas import ArticleCreate, UserCreate, UserPartialUpdate  # noqa: E402
from app.security import ApiError, check_password, decode, make_password, new_session_id  # noqa: E402
from app.slug import slugify, suffix  # noqa: E402

# Produced by Django 5.2.1: make_password("s3cret-pw", salt="abcdefghijklmnopqrstuv")
DJANGO_HASH = "pbkdf2_sha256$1000000$abcdefghijklmnopqrstuv$Xam6SViHv8dSJVrRLRe0i7TPrWdrleSvLcLPO4L3vkk="
# Produced by PyJWT 2.x with the jwt-ninja payload: exp 4102444800 (2100-01-01), user 7, session "sess-abc"
PYJWT = (
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXBlIjoiYWNjZXNzIiwiZXhwIjo0MTAyNDQ0ODAwLCJ1c2VyX2lkIjo3LCJzZXNzaW9uX2lkIjoic2Vzcy1hYmMifQ"
    ".TECMln8NlnSXzpFJqbdMTNTBlVz2QUImsCDqZCoCgYk"
)


class Passwords(unittest.TestCase):
    def test_a_hash_written_by_django_verifies(self) -> None:
        self.assertTrue(check_password("s3cret-pw", DJANGO_HASH))
        self.assertFalse(check_password("s3cret-pX", DJANGO_HASH))

    def test_a_hash_written_here_has_the_django_format(self) -> None:
        h = make_password("hunter2hunter2", 1000)
        self.assertRegex(h, r"^pbkdf2_sha256\$1000\$[A-Za-z0-9]{22}\$[A-Za-z0-9+/]{43}=$")
        self.assertTrue(check_password("hunter2hunter2", h))
        self.assertFalse(check_password("nope", h))

    def test_unknown_algorithms_and_malformed_encodings_never_match(self) -> None:
        for bad in ("md5$salt$abc", "pbkdf2_sha256$abc$salt$hash", "!unusable"):
            self.assertFalse(check_password("x", bad))

    def test_session_ids_are_43_url_safe_characters(self) -> None:
        self.assertRegex(new_session_id(), r"^[A-Za-z0-9_-]{43}$")


class Tokens(unittest.TestCase):
    def test_a_token_issued_by_django_decodes(self) -> None:
        p = decode(PYJWT) if config.JWT_SECRET else None
        # the fixed token is expired only after 2100: it must decode with the project's key
        self.assertEqual((p.user_id, p.session_id, p.type) if p else None, (7, "sess-abc", "access"))

    def test_a_token_made_here_is_byte_identical_to_pyjwt_output(self) -> None:
        claims = {"type": "access", "exp": 4102444800, "user_id": 7, "session_id": "sess-abc"}
        self.assertEqual(jwt.encode(claims, config.JWT_SECRET, algorithm="HS256"), PYJWT)

    def test_garbage_and_wrong_keys_are_invalid(self) -> None:
        for bad in (PYJWT + "x", "garbage", "a.b.c"):
            with self.assertRaises(ApiError):
                decode(bad)


class Slugs(unittest.TestCase):
    def test_slugify_matches_django(self) -> None:
        # expected values are Django 5.2.1 `slugify` output
        for value, expected in (
            ("Hello World", "hello-world"),
            ("ÄÖ Ünï", "ao-uni"),
            ("!!!", ""),
            ("  a--b__c  ", "a-b__c"),
            ("Ça va? Oui_ça va", "ca-va-oui_ca-va"),
        ):
            self.assertEqual(slugify(value), expected)

    def test_the_duplicate_suffix_is_8_hex_characters(self) -> None:
        self.assertRegex(suffix(), r"^[0-9a-f]{8}$")


class Validation(unittest.TestCase):
    def fail(self, schema, raw: bytes) -> Reply:
        with self.assertRaises(Reply) as ctx:
            parse_body(raw, schema)
        return ctx.exception

    def test_no_body_is_a_422_on_data_and_bad_json_a_400(self) -> None:
        self.assertEqual(self.fail(UserCreate, b"").body, {"errors": {"data": ["Field required"]}})
        r = self.fail(UserCreate, b"{")
        self.assertEqual((r.status, r.body), (400, {"detail": "Cannot parse request body"}))

    def test_errors_are_grouped_by_the_last_element_of_the_location(self) -> None:
        r = self.fail(UserCreate, b'{"user": {"email": "", "password": 5}}')
        self.assertEqual(
            r.body,
            {"errors": {"email": ["can't be blank"], "password": ["Input should be a valid string"], "username": ["Field required"]}},
        )

    def test_a_string_has_a_title_method_that_the_getter_calls(self) -> None:
        r = self.fail(ArticleCreate, b'{"article": "x"}')
        self.assertEqual(r.body["errors"], {"description": ["Field required"], "body": ["Field required"]})

    def test_an_object_or_absent_value_means_not_given_in_a_partial_update(self) -> None:
        u = parse_body(b'{"user": {"bio": null, "image": {}}}', UserPartialUpdate).user
        self.assertEqual(u.bio, "")
        self.assertEqual(u.model_fields_set, {"bio", "image"})


class Windows(unittest.TestCase):
    def test_slices(self) -> None:
        self.assertEqual(window(0, 20), (0, 20))
        self.assertIsNone(window(5, 0))
        self.assertIsNone(window(5, -2))
        for offset, limit in ((-1, 5), (0, -1)):
            with self.assertRaises(Reply):
                window(offset, limit)


class Paths(unittest.TestCase):
    def test_resource_names(self) -> None:
        self.assertEqual(resource_from_path("/api/articles/x/comments/1"), "comment")
        self.assertEqual(resource_from_path("/api/profiles/x/follow"), "profile")
        self.assertEqual(resource_from_path("/api/articles/x"), "article")
        self.assertEqual(resource_from_path("/api/user"), "resource")


if __name__ == "__main__":
    unittest.main()

"""Baby Buddy's management command `createuser`, for the port's database:

    python -m app.manage createuser --username NAME --password PASS [--email E] [--read-only | --caregiver] [--is-staff]

The same options and the same account as `manage.py createuser` of the original (babybuddy/management/commands).
Migrations are Alembic's: `alembic upgrade head`.
"""

import argparse
import sys
import unicodedata

from sqlalchemy import select

from . import compat, schema as m
from .clock import now
from .db import SessionLocal
from .resources import new_settings
from .settings import CAREGIVER_GROUP_NAME, READ_ONLY_GROUP_NAME


def createuser(username, password, email="", read_only=False, caregiver=False, is_staff=False):
    if read_only and caregiver:
        raise SystemExit("A user cannot be both read-only and caregiver. Choose one of --read-only or --caregiver.")
    if caregiver and is_staff:
        raise SystemExit("A user cannot be both staff and caregiver. Choose one of --is-staff or --caregiver.")
    if not username:
        raise SystemExit("Error: Username cannot be blank.")
    if password is None:
        raise SystemExit("Error: --password is required (no interactive prompt in the port).")
    with SessionLocal() as db:
        if db.scalar(select(m.AuthUser.id).where(m.AuthUser.username == username)) is not None:
            raise SystemExit("Error: The username is already taken.")
        user = m.AuthUser(
            username=unicodedata.normalize("NFKC", username),
            email=email or "",
            first_name="",
            last_name="",
            password=compat.make_password(password),
            is_superuser=not (read_only or caregiver),
            is_staff=is_staff,
            is_active=True,
            date_joined=now(),
            last_login=None,
        )
        db.add(user)
        db.flush()
        db.add(new_settings(user.id))
        if read_only or caregiver:
            name = READ_ONLY_GROUP_NAME if read_only else CAREGIVER_GROUP_NAME
            group = db.scalar(select(m.AuthGroup).where(m.AuthGroup.name == name))
            db.add(m.AuthUserGroups(user_id=user.id, group_id=group.id))
        db.commit()
    print(f"User {username} created successfully.")


def main(argv=None):
    p = argparse.ArgumentParser(prog="python -m app.manage")
    sub = p.add_subparsers(dest="command", required=True)
    c = sub.add_parser("createuser", help="Used to create a user")
    c.add_argument("--username")
    c.add_argument("--email", default="")
    c.add_argument("--password")
    c.add_argument("--read-only", action="store_true")
    c.add_argument("--caregiver", action="store_true")
    c.add_argument("--is-staff", action="store_true")
    a = p.parse_args(argv)
    if a.command == "createuser":
        createuser(a.username, a.password, a.email, a.read_only, a.caregiver, a.is_staff)


if __name__ == "__main__":
    main(sys.argv[1:])

"""The rows the original's migrations write: content types and permissions (with the original's ids, which
core_tagged and the group permissions refer to), the read_only and caregiver groups with their permissions, the nap
settings, the WHO percentile tables (the original's CSV files, data/), and the first account, admin/admin, that the
original's `migrate` command creates.

Revision ID: 0002
Revises: 0001
"""

import csv
import datetime
import json
import pathlib

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

DATA = pathlib.Path(__file__).resolve().parent.parent / "data"


def _table(name, *cols):
    return sa.table(name, *[sa.column(c) for c in cols])


def _percentiles(table, kind, sex, filename, age_column):
    rows = []
    with open(DATA / filename) as f:
        for row in csv.DictReader(f):
            rows.append(
                {
                    "age_in_days": datetime.timedelta(days=float(row[age_column])),
                    "sex": sex,
                    "p3_%s" % kind: float(row["P3"]),
                    "p15_%s" % kind: float(row["P15"]),
                    "p50_%s" % kind: float(row["P50"]),
                    "p85_%s" % kind: float(row["P85"]),
                    "p97_%s" % kind: float(row["P97"]),
                }
            )
    op.bulk_insert(table, rows)


def upgrade():
    from app import compat
    from app.clock import now

    data = json.loads((DATA / "auth.json").read_text())
    op.bulk_insert(_table("django_content_type", "id", "app_label", "model"), data["content_types"])
    op.bulk_insert(_table("auth_permission", "id", "name", "content_type_id", "codename"), data["permissions"])
    op.bulk_insert(_table("auth_group", "id", "name"), data["groups"])
    op.bulk_insert(_table("auth_group_permissions", "id", "group_id", "permission_id"), data["group_permissions"])
    op.bulk_insert(
        _table("dbsettings_setting", "id", "module_name", "class_name", "attribute_name", "value"), data["dbsettings"]
    )
    # the rows above keep their ids: move each identity on past them
    for table in ("django_content_type", "auth_permission", "auth_group", "auth_group_permissions", "dbsettings_setting"):
        op.execute(
            "select setval(pg_get_serial_sequence('%s', 'id'), (select max(id) from %s))" % (table, table)
        )

    cols = ("age_in_days", "sex", "p3_%s", "p15_%s", "p50_%s", "p85_%s", "p97_%s")
    weight = _table("core_weightpercentile", *[c % "weight" if "%" in c else c for c in cols])
    height = _table("core_heightpercentile", *[c % "height" if "%" in c else c for c in cols])
    _percentiles(weight, "weight", "boy", "weight_percentile_boys.csv", "Age")
    _percentiles(weight, "weight", "girl", "weight_percentile_girls.csv", "Age")
    _percentiles(height, "height", "boy", "height_percentile_boys.csv", "Day")
    _percentiles(height, "height", "girl", "height_percentile_girls.csv", "Day")

    # babybuddy/management/commands/migrate.py: admin/admin, a superuser, with its settings row
    t = now()
    conn = op.get_bind()
    uid = conn.execute(
        sa.text(
            "insert into auth_user (password, last_login, is_superuser, username, first_name, last_name, email, "
            "is_staff, is_active, date_joined) values (:p, null, true, 'admin', '', '', '', true, true, :t) returning id"
        ),
        {"p": compat.make_password("admin"), "t": t},
    ).scalar()
    conn.execute(
        sa.text(
            "insert into babybuddy_settings (user_id, dashboard_refresh_rate, dashboard_hide_empty, dashboard_hide_age, "
            "language, timezone, pagination_count, access_expires) "
            "values (:u, interval '1 minute', false, null, 'en-US', 'UTC', 25, null)"
        ),
        {"u": uid},
    )


def downgrade():
    for table in (
        "babybuddy_settings", "auth_user", "core_heightpercentile", "core_weightpercentile", "dbsettings_setting",
        "auth_group_permissions", "auth_group", "auth_permission", "django_content_type",
    ):
        op.execute("delete from %s" % table)

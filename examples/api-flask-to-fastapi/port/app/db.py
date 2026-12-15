"""Tables, named and typed exactly like the Flask original's SQLAlchemy models, so the same DB mapping reads both."""
import os
from datetime import datetime, timezone

from sqlalchemy import (Column, DateTime, ForeignKey, Integer, LargeBinary, MetaData, String, Table, Text,
                        create_engine)

engine = create_engine(os.environ.get("DATABASE_URL", "sqlite:///./conduit.db"), connect_args={"check_same_thread": False})
metadata = MetaData()


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


users = Table(
    "users", metadata,
    Column("id", Integer, primary_key=True),
    Column("username", String(80), unique=True, nullable=False),
    Column("email", String(100), unique=True, nullable=False),
    Column("password", LargeBinary(128), nullable=True),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    Column("bio", String(300), nullable=True),
    Column("image", String(120), nullable=True),
)
userprofile = Table(
    "userprofile", metadata,
    Column("id", Integer, primary_key=True),
    Column("user_id", ForeignKey("users.id"), nullable=False),
)
# The original declares both columns against userprofile.user_id but stores profile ids in them.
followers_assoc = Table(
    "followers_assoc", metadata,
    Column("follower", Integer, ForeignKey("userprofile.user_id")),
    Column("followed_by", Integer, ForeignKey("userprofile.user_id")),
)
tags = Table(
    "tags", metadata,
    Column("id", Integer, primary_key=True),
    Column("tagname", String(100)),
)
article = Table(
    "article", metadata,
    Column("id", Integer, primary_key=True),
    Column("slug", Text, unique=True),
    Column("title", String(100), nullable=False),
    Column("description", Text, nullable=False),
    Column("body", Text),
    Column("createdAt", DateTime, nullable=False),
    Column("updatedAt", DateTime, nullable=False),
    Column("author_id", ForeignKey("userprofile.id"), nullable=False),
)
comment = Table(
    "comment", metadata,
    Column("id", Integer, primary_key=True),
    Column("body", Text),
    Column("createdAt", DateTime, nullable=False),
    Column("updatedAt", DateTime, nullable=False),
    Column("author_id", ForeignKey("userprofile.id"), nullable=False),
    Column("article_id", ForeignKey("article.id"), nullable=False),
)
favoritor_assoc = Table(
    "favoritor_assoc", metadata,
    Column("favoriter", Integer, ForeignKey("userprofile.id")),
    Column("favorited_article", Integer, ForeignKey("article.id")),
)
tag_assoc = Table(
    "tag_assoc", metadata,
    Column("tag", Integer, ForeignKey("tags.id")),
    Column("article", Integer, ForeignKey("article.id")),
)


def create_all() -> None:
    metadata.create_all(engine)


def get_conn():
    """One connection (and transaction) per request. Anything not committed is rolled back on close."""
    conn = engine.connect()
    try:
        yield conn
    finally:
        conn.close()

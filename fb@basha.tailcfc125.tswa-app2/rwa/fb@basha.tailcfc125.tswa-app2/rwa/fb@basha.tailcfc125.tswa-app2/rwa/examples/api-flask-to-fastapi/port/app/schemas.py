"""Response models. Field names and the envelope match the original's marshmallow dumps."""
from datetime import datetime, timezone

from pydantic import BaseModel


def iso(dt: datetime | None) -> str | None:
    """marshmallow 2 DateTime: naive values are UTC, rendered with an explicit +00:00 offset."""
    if dt is None:
        return None
    dt = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    return dt.isoformat()


class UserOut(BaseModel):
    username: str
    email: str
    bio: str | None
    image: str | None
    token: str
    createdAt: str | None
    updatedAt: str | None


class UserEnvelope(BaseModel):
    user: UserOut


class ProfileOut(BaseModel):
    username: str
    email: str
    bio: str | None
    image: str | None
    following: bool


class ProfileEnvelope(BaseModel):
    profile: ProfileOut


class ArticleOut(BaseModel):
    slug: str | None
    title: str
    description: str
    body: str | None
    createdAt: str | None
    updatedAt: str | None
    author: ProfileOut
    tagList: list[str]
    favoritesCount: int
    favorited: bool


class ArticleEnvelope(BaseModel):
    article: ArticleOut


class ArticlesOut(BaseModel):
    articles: list[ArticleOut]
    articlesCount: int


class CommentOut(BaseModel):
    id: int
    body: str | None
    createdAt: str | None
    updatedAt: str | None
    author: ProfileOut


class CommentEnvelope(BaseModel):
    comment: CommentOut


class CommentsOut(BaseModel):
    comments: list[CommentOut]


class TagsOut(BaseModel):
    tags: list[str | None]

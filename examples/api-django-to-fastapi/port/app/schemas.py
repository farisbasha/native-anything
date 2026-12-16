"""Input schemas. Django: apps/accounts/schemas.py, apps/articles/schemas.py, apps/comments/schemas.py (pydantic v2,
the same validators and the same messages; the Django `ModelSchema` fields are written out with their column limits)."""

from typing import Annotated, Any

from pydantic import AfterValidator, BaseModel, Field, SerializeAsAny, StringConstraints, WithJsonSchema, field_validator
from pydantic.networks import validate_email
from pydantic_core import PydanticCustomError

from .ninja_compat import NinjaSchema


class _Empty(BaseModel):
    """An instance stands for "not given" (different from None)."""


EMPTY = _Empty()

# Plain `str` checked by the `email_format` validator of each input schema, outside any union, so that a malformed
# value yields one error located on the field itself
Email = Annotated[str, WithJsonSchema({"type": "string", "format": "email"})]
Password = Annotated[str, StringConstraints(max_length=128)]  # accounts_user.password varchar(128)
Username = Annotated[str, StringConstraints(max_length=60)]  # accounts_user.username varchar(60)


def none_to_blank(v: Any) -> Any:
    return "" if v is None else v


def valid_email(v: str) -> str:
    """The validation and normalisation of pydantic's `EmailStr`, with the message the spec expects."""
    try:
        return validate_email(v)[1]
    except PydanticCustomError:
        raise ValueError("is invalid") from None


class UserInCreate(NinjaSchema):
    email: Email
    password: Password
    username: Username

    @field_validator("email", "password", "username", mode="before")
    @classmethod
    def non_empty(cls, v: object) -> object:
        if isinstance(v, str) and not v:
            raise ValueError("can't be blank")
        return v

    @field_validator("email", mode="after")
    @classmethod
    def email_format(cls, v: str) -> str:
        return valid_email(v)


class UserCreate(NinjaSchema):
    user: UserInCreate


class UserInLogin(NinjaSchema):
    email: Email
    password: Password

    @field_validator("email", "password")
    @classmethod
    def non_empty(cls, v: str) -> str:
        if not v:
            raise ValueError("can't be blank")
        return v

    # runs after `non_empty`, so that a blank email is only "can't be blank"
    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        return valid_email(v)


class UserLogin(NinjaSchema):
    user: UserInLogin


class UserInPartialUpdate(NinjaSchema):
    email: Annotated[Email | None | _Empty, AfterValidator(none_to_blank)] = EMPTY
    bio: Annotated[str | None | _Empty, AfterValidator(none_to_blank)] = EMPTY
    image: Annotated[str | None | _Empty, AfterValidator(none_to_blank)] = EMPTY
    username: Annotated[str | None | _Empty, AfterValidator(none_to_blank)] = EMPTY
    password: Annotated[str | None | _Empty, AfterValidator(none_to_blank)] = EMPTY

    @field_validator("email", "username", "password", mode="after")
    @classmethod
    def non_empty(cls, v: object) -> object:
        if isinstance(v, str) and not v:
            raise ValueError("can't be blank")
        return v

    @field_validator("email", mode="after")
    @classmethod
    def email_format(cls, v: object) -> object:
        return valid_email(v) if isinstance(v, str) else v

    # NIST 800-63B section 5.1.1.2: memorized secrets must be at least 8 chars
    @field_validator("password", mode="after")
    @classmethod
    def password_min_length(cls, v: object) -> object:
        if isinstance(v, str) and 0 < len(v) < 8:
            raise ValueError("must be at least 8 characters long")
        return v


class UserPartialUpdate(NinjaSchema):
    user: UserInPartialUpdate


class ArticleInCreate(NinjaSchema):
    title: str
    summary: str = Field(alias="description")
    content: str = Field(alias="body")
    tags: SerializeAsAny[list[str]] = Field(EMPTY, alias="tagList")

    @field_validator("content", "summary", "title")
    @classmethod
    def check_not_empty(cls, v: str) -> str:
        if not v:
            raise ValueError("can't be blank")
        return v


class ArticleCreate(NinjaSchema):
    article: ArticleInCreate


class ArticleInPartialUpdate(NinjaSchema):
    title: str | None = None
    summary: str | None = Field(None, alias="description")
    content: str | None = Field(None, alias="body")
    tags: SerializeAsAny[list[str]] = Field(EMPTY, alias="tagList")

    @field_validator("content", "summary", "title")
    @classmethod
    def check_not_empty(cls, v: str | None) -> str | None:
        if v is not None and not v:
            raise ValueError("can't be blank")
        return v


class ArticlePartialUpdate(NinjaSchema):
    article: ArticleInPartialUpdate


class CommentIn(NinjaSchema):
    body: str

    @field_validator("body")
    @classmethod
    def non_empty(cls, v: str) -> str:
        if not v:
            raise ValueError("can't be blank")
        return v


class CommentCreate(NinjaSchema):
    comment: CommentIn

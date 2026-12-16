import re
import unicodedata
import uuid


def slugify(value: str) -> str:
    """django.utils.text.slugify(value): NFKD to ASCII, drop what is not a word character, space or hyphen, collapse."""
    value = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"[^\w\s-]", "", value.lower())
    return re.sub(r"[-\s]+", "-", value).strip("-_")


def suffix() -> str:
    """`uuid.uuid4().hex[:8]`"""
    return uuid.uuid4().hex[:8]

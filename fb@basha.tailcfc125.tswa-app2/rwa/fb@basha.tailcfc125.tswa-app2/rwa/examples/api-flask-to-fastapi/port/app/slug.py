"""unicode_slugify.slugify as the original calls it: letters and digits of any script, '-_~', spaces become '-'."""
import re
import unicodedata

_OK = "-_~"


def slugify(s: str) -> str:
    rv = []
    for c in unicodedata.normalize("NFKC", s):
        cat = unicodedata.category(c)[0]
        if cat in "LN" or c in _OK:
            rv.append(c)
        elif cat == "Z":
            rv.append(" ")
    new = "".join(rv).strip()
    return re.sub(r"[-\s]+", "-", new).lower()

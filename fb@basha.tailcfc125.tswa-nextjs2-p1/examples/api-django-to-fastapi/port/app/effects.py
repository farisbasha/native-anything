"""Side effects (the fixture patch, helpers/effects.py): mail over SMTP and a webhook POST.

They run inside the request, after the database write, and a failure is a 500: `send_mail(...)` raises on an SMTP error
and `urlopen(...)` on a non-2xx answer."""

import json
import smtplib
import urllib.request
from email.message import EmailMessage
from typing import Any

from . import config


def send_mail(to: str, subject: str, text: str) -> None:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = config.MAIL_FROM
    message["To"] = to
    message.set_content(text, charset="utf-8", cte="quoted-printable")
    with smtplib.SMTP(config.MAIL_HOST, config.MAIL_PORT, timeout=10) as smtp:
        smtp.send_message(message)


def author_followed(author: dict[str, Any], follower: dict[str, Any]) -> None:
    send_mail(
        author["email"],
        f"{follower['username']} is now following you",
        f"Hi {author['username']},\n\n{follower['username']} is now following you.\n",
    )


def comment_posted(comment: dict[str, Any], article: dict[str, Any], owner: dict[str, Any], commenter: dict[str, Any]) -> None:
    # authors are not told about their own comments
    if owner["id"] == comment["author_id"]:
        return
    send_mail(
        owner["email"],
        f'New comment on "{article["title"]}"',
        f'Hi {owner["username"]},\n\n{commenter["username"]} commented on "{article["title"]}":\n\n{comment["content"]}',
    )


def article_published(article: dict[str, Any], author: dict[str, Any]) -> None:
    url = config.WEBHOOK_URL
    if not url:
        return
    payload = {
        "event": "article.published",
        "slug": article["slug"],
        "title": article["title"],
        "author": author["username"],
    }
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    urllib.request.urlopen(request, timeout=3).read()

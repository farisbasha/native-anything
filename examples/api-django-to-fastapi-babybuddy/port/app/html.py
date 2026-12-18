"""The HTML answers Django gives outside DRF: its 404 and 500 pages (Baby Buddy's error templates, in
templates/), the CSRF failure page, redirects and 405s of the sign-in views.
"""

import pathlib

from fastapi.responses import Response
from jinja2 import Environment, FileSystemLoader

# The names `collectstatic` gave these files at the pinned commit (static/staticfiles.json of the original).
STATIC = {
    "babybuddy/root/apple-touch-icon.png": "babybuddy/root/apple-touch-icon.bdc75cec89fa.png",
    "babybuddy/root/apple-touch-startup-image.png": "babybuddy/root/apple-touch-startup-image.749726217484.png",
    "babybuddy/root/favicon.svg": "babybuddy/root/favicon.12fe726d0bac.svg",
    "babybuddy/root/site.webmanifest": "babybuddy/root/site.a51ddd8684c9.webmanifest",
    "babybuddy/root/safari-pinned-tab.svg": "babybuddy/root/safari-pinned-tab.e8c8ac2f55f5.svg",
    "babybuddy/root/favicon.ico": "babybuddy/root/favicon.ee5ebcd40fb9.ico",
    "babybuddy/css/app.css": "babybuddy/css/app.b6129603fa44.css",
    "babybuddy/logo/logo-sad.png": "babybuddy/logo/logo-sad.47c3d5c2d397.png",
    "babybuddy/js/vendor.js": "babybuddy/js/vendor.7606a4559e55.js",
    "babybuddy/js/app.js": "babybuddy/js/app.5097e8ec3b64.js",
}

env = Environment(
    loader=FileSystemLoader(str(pathlib.Path(__file__).parent / "templates")),
    autoescape=False,
    keep_trailing_newline=True,
)
env.globals["static"] = lambda p: "/static/" + STATIC[p]

HTML = "text/html; charset=utf-8"


def _page(name, status, **ctx):
    body = env.get_template(name).render(LANGUAGE_CODE="en-us", user_is_authenticated=False, **ctx)
    return Response(content=body.encode(), status_code=status, headers={"content-type": HTML})


def page_404(path):
    return _page("error/404.html", 404, request_path=path)


def page_500():
    return _page("error/500.html", 500)


# django/views/templates/csrf_403.html with DEBUG = False
CSRF_403 = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta http-equiv="content-type" content="text/html; charset=utf-8">
  <meta name="robots" content="NONE,NOARCHIVE">
  <title>403 Forbidden</title>
  <style>
    html * { padding:0; margin:0; }
    body * { padding:10px 20px; }
    body * * { padding:0; }
    body { font-family: sans-serif; background:#eee; color:#000; }
    body>div { border-bottom:1px solid #ddd; }
    h1 { font-weight:normal; margin-bottom:.4em; }
    h1 span { font-size:60%; color:#666; font-weight:normal; }
    #info { background:#f6f6f6; }
    #info ul { margin: 0.5em 4em; }
    #info p, #summary p { padding-top:10px; }
    #summary { background: #ffc; }
    #explanation { background:#eee; border-bottom: 0px none; }
  </style>
</head>
<body>
<div id="summary">
  <h1>Forbidden <span>(403)</span></h1>
  <p>CSRF verification failed. Request aborted.</p>
@@NO_COOKIE@@</div>

<div id="explanation">
  <p><small>More information is available with DEBUG=True.</small></p>
</div>

</body>
</html>
"""

NO_COOKIE = """\n
  <p>You are seeing this message because this site requires a CSRF cookie when submitting forms. This cookie is required for security reasons, to ensure that your browser is not being hijacked by third parties.</p>
  <p>If you have configured your browser to disable cookies, please re-enable them, at least for this site, or for “same-origin” requests.</p>

"""


def csrf_failure(no_cookie=False):
    body = CSRF_403.replace("@@NO_COOKIE@@", NO_COOKIE if no_cookie else "\n\n")
    return Response(content=body.encode(), status_code=403, headers={"content-type": HTML})


def redirect(location, permanent=False):
    return Response(content=b"", status_code=301 if permanent else 302, headers={"location": location, "content-type": HTML})


def not_allowed(methods):
    return Response(content=b"", status_code=405, headers={"allow": ", ".join(methods), "content-type": HTML})


def login_form_not_ported(status=200):
    """The sign-in form page is not part of this port (PREREG.md, "Not compared")."""
    return Response(content=b"", status_code=status, headers={"content-type": HTML})

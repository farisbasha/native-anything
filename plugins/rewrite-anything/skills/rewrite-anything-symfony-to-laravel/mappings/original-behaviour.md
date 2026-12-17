---
when: phase=plan|port|fix, mode=api
level: should
check: review
evidence: examples/symfony-demo/PREREG.md
---
# Symfony Demo: what the original does that the port must keep

Observed on the pinned original before the port (PREREG.md, "A/A runs"), each with the source line that causes it. Rules about how
to write it in Laravel come from the port log and are not here yet.

| id | Symfony | Laravel | Why |
|---|---|---|---|
| keep.01 | Forms carry the literal value `csrf-token`; a POST without a same-origin `Origin` header is refused (stateless CSRF, `framework.csrf_protection.stateless_token_ids`) | Render the same field value and refuse the same requests | A port that renders a random `_token` changes every form's HTML, and one that skips the check accepts cross-site posts the original refuses. |
| keep.02 | The delete form alone uses a session token (`csrf_token('delete')`), different on every render | Keep a per-render token for that form only | It is the one value that differs between two runs of the original; capture it, never mask the whole form. |
| keep.03 | No `Set-Cookie` on a page for a visitor without a session; flash messages are read only when the request had one | Start the session only when something is written to it | The cookie comparison fails a port that sets a session cookie on every page. |
| keep.04 | Writes answer 303, form errors 422, sign-in and the firewall 302 with an absolute `Location` built from the `Host` header | The same status codes and the same absolute URLs | A port that answers 302 for every redirect, or 200 for an invalid form, differs on every write. |
| keep.05 | A new post with an empty date answers 500 | Answer 500 too | The original's own error. Repairing it is a behaviour change. |
| keep.06 | The Live Component re-renders by POST with a `data` field; `@checksum` is base64 of an HMAC-SHA256, keyed with the application secret, over the props as JSON with sorted keys; a wrong one answers 400 | Compute and check the same checksum | The page HTML embeds the checksum, so a different algorithm or key changes every search page. |

Evidence: [csrf.yaml](https://github.com/symfony/demo/blob/8095ee63132d06faf494026ccd51e5c539da03d7/config/packages/csrf.yaml), [_delete_form.html.twig](https://github.com/symfony/demo/blob/8095ee63132d06faf494026ccd51e5c539da03d7/templates/admin/blog/_delete_form.html.twig),
[_flash_messages.html.twig](https://github.com/symfony/demo/blob/8095ee63132d06faf494026ccd51e5c539da03d7/templates/default/_flash_messages.html.twig),
[BlogController (303)](https://github.com/symfony/demo/blob/8095ee63132d06faf494026ccd51e5c539da03d7/src/Controller/Admin/BlogController.php),
[the checksum](https://github.com/symfony/ux/blob/v2.31.0/src/LiveComponent/src/LiveComponentHydrator.php),
[PREREG.md](../examples/symfony-demo/PREREG.md).

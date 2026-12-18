---
when: phase=plan|port|fix, mode=api
level: should
check: review
evidence: proof/PREREG.md
---
# The original: what a CodeIgniter 3 port must keep

Observed on the pinned original before the port (PREREG.md, "A/A runs"), each with the source line that causes it. Rules about how
to write it in Laravel come from the port log and are not here yet.

| id | CodeIgniter 3 | Laravel | Why |
|---|---|---|---|
| keep.01 | `redirect()` answers **307** to a GET and **303** to anything else (HTTP/1.1), with an absolute `Location` built from `base_url` (`IP_URL`), never from the `Host` header | The same codes and the same absolute URLs | Laravel's `redirect()` answers 302: every redirect of the port would differ. |
| keep.02 | CSRF: the cookie `ip_csrf_cookie` and the field `_ip_csrf` must be equal; any 32-hex value in the cookie is accepted and set again on every response; a mismatch answers 403 with "The action you have requested is not allowed." | The same cookie, field, check and error page | Laravel's `VerifyCsrfToken` uses a session token and answers 419. |
| keep.03 | A failed sign-in redirects back to the form with one generic flash message and writes a row to `ip_login_log` | The same message and the same row | The sign-in log is one of the compared tables. |
| keep.04 | The client form treats a POST without `is_update=1` as a new client and refuses a name and surname that exist ("Client already exists!", 303 back to the form) | Keep the field and the check | An edit sent without the field is refused by the original. |
| keep.05 | An account of user type 2 (guest) is sent to `guest`; a guest with no client, and any guest on an administrator page, ends on the sign-in page | The same guards | The access matrix replays every request as the guest. |
| keep.06 | Deletes are POST only (`ensure_valid_post_request`): a GET answers 404 | The same | A port with a GET route deletes from a link. |
| keep.07 | A valid POST delete deletes nothing: `csrf_verify()` removes `_ip_csrf` from `$_POST`, then `verify_csrf_token()` reads it again, finds nothing and answers 303 to `<module>/index` with the flash key `invalid_request` | Keep it | The original's own behaviour (PORT-LOG entry 5); repairing it changes the rows and the pages. |
| keep.08 | The welcome page is a plain `CI_Controller` (no settings loaded: its asset links end in `?v=`); an AJAX controller answers an empty 200 to a plain request; a GET to any URL containing `delete` is a 404 before the session starts | The same | Small things the compare sees (PORT-LOG entry 14). |

Evidence: [PORT-LOG.md](../proof/PORT-LOG.md) entries 5 and 14, [url_helper redirect()](https://github.com/pocketarc/codeigniter/blob/eb3ac6b68780bb317664bdab2423b1da63510dff/system/helpers/url_helper.php),
[config.php (CSRF)](https://github.com/InvoicePlane/InvoicePlane/blob/aaeea1e4825785c6138fa84be49ac373bac4f0af/application/config/config.php#L510-L515),
[Sessions.php](https://github.com/InvoicePlane/InvoicePlane/blob/aaeea1e4825785c6138fa84be49ac373bac4f0af/application/modules/sessions/controllers/Sessions.php),
[Clients.php form()](https://github.com/InvoicePlane/InvoicePlane/blob/aaeea1e4825785c6138fa84be49ac373bac4f0af/application/modules/clients/controllers/Clients.php#L77-L98),
[User_Controller.php](https://github.com/InvoicePlane/InvoicePlane/blob/aaeea1e4825785c6138fa84be49ac373bac4f0af/application/core/User_Controller.php), [PREREG.md](../proof/PREREG.md) (A/A run 50124945060).

<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Security\Csrf;
use App\Security\Security;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * src/Controller/SecurityController.php (the sign-in page) and what security.yaml's firewall does around it: the form_login
 * check on POST to the same path, the remember-me cookie, the logout path.
 */
class SecurityController
{
    public function login(Request $request, string $_locale)
    {
        if ($request->isMethod('POST')) {
            return $this->check($request);
        }
        if (Security::user(false)) {
            return new RedirectResponse(path('blog_index'));
        }
        // after signing in, go to the admin unless another page was asked for first
        Security::saveTargetPath($request, path('admin_index'));
        $session = $request->session();
        $error = $session->pull(Security::LAST_ERROR);

        return view('security.login', ['last_username' => (string) $session->get(Security::LAST_USERNAME, ''), 'error' => $error]);
    }

    /** form_login: CSRF ("authenticate"), user, password; failure back to the form with the error, success to the target. */
    private function check(Request $request): RedirectResponse
    {
        Context::get()->sessionUsed = true;
        $session = $request->session();
        $username = (string) $request->request->get('_username', '');
        $session->put(Security::LAST_USERNAME, $username);
        $error = null;
        $user = null;
        if (! Csrf::isValid('authenticate', (string) $request->request->get('_csrf_token'), $request)) {
            $error = 'Invalid CSRF token.';
        } else {
            $user = User::where('username', $username)->first();
            if (! $user || ! Hash::check((string) $request->request->get('_password', ''), $user->password)) {
                $error = 'Invalid credentials.';
            }
        }
        if (null !== $error) {
            $session->put(Security::LAST_ERROR, $error);
            $response = new RedirectResponse(url_abs('security_login'));
            Security::clearRememberMe($response);

            return $response;
        }

        $target = (string) $request->request->get('_target_path', '');
        if ('' === $target) {
            $target = (string) $session->pull(Security::TARGET_PATH, '');
        }
        if ('' === $target) {
            $target = path('blog_index');
        }
        $response = new RedirectResponse(str_starts_with($target, '/') ? $request->getSchemeAndHttpHost().$target : $target);
        $remember = (string) $request->request->get('_remember_me', '');
        Security::login($request, $user, '' !== $remember && in_array(strtolower($remember), ['true', 'on', '1', 'yes'], true), $response);

        return $response;
    }

    /** GET /logout?_csrf_token=...: the stateless "logout" token; without a valid one the answer is the 403 page. */
    public function logout(Request $request)
    {
        Context::get()->sessionUsed = true;
        if (! Csrf::isValid('logout', (string) $request->query('_csrf_token'), $request)) {
            Context::get()->controllerRan = false; // the original's logout listener answers before any controller
            throw new AccessDeniedHttpException('Invalid CSRF token.');
        }
        $response = new RedirectResponse(url_abs('homepage', ['_locale' => 'en']));
        Security::logout($request, $response);

        return $response;
    }
}

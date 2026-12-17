<?php

namespace App\Http\Controllers;

use DateTime;
use Exception;
use Illuminate\Support\Facades\DB;

/**
 * modules/sessions/controllers/Sessions.php and models/Mdl_sessions.php: sign-in (the per-account and per-IP failure
 * counters in ip_login_log, the generic error flash, a fresh session id), sign-out, and the password reset form.
 */
final class Sessions extends Controller
{
    public function index(): never
    {
        $this->redirect('sessions/login');
    }

    public function login()
    {
        $viewData = ['login_logo' => get_setting('login_logo')];
        if ($this->post('btn_login')) {
            if ($this->authenticate($this->post('email'), $this->post('password'))) {
                if ($this->session()->userdata('user_type') == 1) {
                    $this->redirect('dashboard');
                } elseif ($this->session()->userdata('user_type') == 2) {
                    $this->redirect('guest');
                }
            } else {
                $this->session()->set_flashdata('alert_error', trans('loginalert_credentials_incorrect'));
                $this->redirect('sessions/login');
            }
        }

        return $this->display(view('sessions.session_login', $viewData)->render());
    }

    public function logout(): never
    {
        $this->session()->sess_destroy();
        $this->redirect('sessions/login');
    }

    public function passwordreset($token = null)
    {
        if ($token) {
            if (preg_match("/[^[:alnum:]\-_]/", $token)) {
                $this->redirect('/');
            }
            $check = $this->loginLogCheck($token);
            if (! empty($check) && $check->log_count > 10) {
                $this->redirect(get_safe_referer('', 'sessions/passwordreset'));
            }
            $this->loginLogAddFailure($token);
            $user = DB::selectOne('SELECT * FROM `ip_users` WHERE `user_passwordreset_token` = ?', [$token]);
            if (empty($user)) {
                $this->session()->set_flashdata('alert_error', trans('password_reset_token_expired'));
                $this->redirect('sessions/passwordreset');
            }
            $this->rejectExpiredPasswordResetToken($user);
            $this->loginLogReset($token);

            return $this->display(view('sessions.session_new_password', ['token' => $token, 'user_id' => $user->user_id])->render());
        }

        return $this->display(view('sessions.session_passwordreset')->render());
    }

    private function authenticate($email, $password): bool
    {
        if ($this->method() !== 'post') {
            return false;
        }
        if ($this->isIpRateLimitedLogin()) {
            return false;
        }
        $loginLog = $this->loginLogCheck($email);
        if (empty($loginLog) || $loginLog->log_count < 10) {
            if ($this->auth($email, $password)) {
                $this->loginLogReset($email);
                $this->loginLogReset($this->loginIpLogKey());

                return true;
            }
            $this->loginLogAddFailure($email);
            $this->recordRateLimitedAttempt($this->loginIpLogKey(), (int) ip_env('LOGIN_IP_WINDOW_MINUTES', 15) * 60);
        }

        return false;
    }

    /** Mdl_sessions::auth() */
    private function auth($email, $password): bool
    {
        $user = DB::selectOne('SELECT * FROM `ip_users` WHERE `user_email` = ?', [$email]);
        if (! $user) {
            return false;
        }
        if (! $user->user_psalt) {
            if (! hash_equals((string) $user->user_password, md5((string) $password))) {
                return false;
            }
            DB::update('UPDATE `ip_users` SET `user_psalt` = ?, `user_password` = ? WHERE `user_id` = ?',
                [generate_secure_salt(), password_hash((string) $password, PASSWORD_BCRYPT), $user->user_id]);
            $user = DB::selectOne('SELECT * FROM `ip_users` WHERE `user_email` = ?', [$email]);
        }
        if (! password_verify((string) $password, (string) $user->user_password)) {
            return false;
        }
        if ((int) $user->user_active !== 1) {
            return false;
        }
        $this->session()->sess_regenerate(true);
        $this->session()->set_userdata([
            'user_type' => $user->user_type,
            'user_id' => $user->user_id,
            'user_name' => $user->user_name,
            'user_email' => $user->user_email,
            'user_company' => $user->user_company,
            'user_language' => $user->user_language ?? 'system',
        ]);

        return true;
    }

    private function isIpRateLimitedLogin(): bool
    {
        $max = (int) ip_env('LOGIN_IP_MAX_ATTEMPTS', 20);
        $window = (int) ip_env('LOGIN_IP_WINDOW_MINUTES', 15);
        $log = $this->rateLimitLogLookup($this->loginIpLogKey());

        return ! empty($log) && $log->log_count >= $max && $this->isWithinWindow($log, $window * 60);
    }

    private function loginIpLogKey(): string
    {
        return 'login_ip:'.hash('sha256', ip_address());
    }

    private function rateLimitLogLookup(string $key)
    {
        return DB::selectOne('SELECT * FROM `ip_login_log` WHERE `login_name` = ?', [$key]);
    }

    private function loginLogCheck($username)
    {
        $row = DB::selectOne('SELECT * FROM `ip_login_log` WHERE `login_name` = ?', [$username]);
        if (! empty($row) && $row->log_count >= 10 && ! $this->isWithinWindow($row, 12 * 3600)) {
            $this->loginLogReset($username);

            return null;
        }

        return $row;
    }

    private function recordRateLimitedAttempt(string $loginName, int $windowSeconds): void
    {
        $log = $this->rateLimitLogLookup($loginName);
        if (! empty($log) && ! $this->isWithinWindow($log, $windowSeconds)) {
            $this->loginLogReset($loginName);
        }
        $this->loginLogAddFailure($loginName);
    }

    private function isWithinWindow(object $log, int $windowSeconds): bool
    {
        try {
            $timestamp = new DateTime($log->log_create_timestamp);
        } catch (Exception) {
            return false;
        }

        return $timestamp->getTimestamp() > (time() - $windowSeconds);
    }

    private function loginLogAddFailure($username): void
    {
        DB::insert('INSERT INTO ip_login_log (login_name, log_count, log_create_timestamp)
             VALUES (?, 1, ?)
             ON DUPLICATE KEY UPDATE log_count = log_count + 1, log_create_timestamp = VALUES(log_create_timestamp)',
            [$username, date('c')]);
    }

    private function loginLogReset($username): void
    {
        DB::delete('DELETE FROM `ip_login_log` WHERE `login_name` = ?', [$username]);
    }

    private function rejectExpiredPasswordResetToken($user): void
    {
        if (empty($user->user_passwordreset_token_expiry)) {
            return;
        }
        $raw = (string) $user->user_passwordreset_token_expiry;
        $utc = new \DateTimeZone('UTC');
        $expiry = DateTime::createFromFormat('!Y-m-d H:i:s', $raw, $utc);
        $errors = DateTime::getLastErrors();
        $invalid = ! preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $raw) || $expiry === false
            || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0));
        if ($invalid || new DateTime('now', $utc) > $expiry) {
            DB::update('UPDATE `ip_users` SET `user_passwordreset_token` = ?, `user_passwordreset_token_expiry` = NULL WHERE `user_id` = ?',
                ['', (int) $user->user_id]);
            $this->session()->set_flashdata('alert_error', trans('password_reset_token_expired'));
            $this->redirect('sessions/passwordreset');
        }
    }
}

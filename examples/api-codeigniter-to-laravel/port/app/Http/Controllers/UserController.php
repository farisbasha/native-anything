<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;

/**
 * User_Controller: the session must carry the required user type (as a string), and the account must still be active and of
 * that type in ip_users; otherwise the session is destroyed (with its "deleted" cookie) and the request goes to the sign-in.
 */
abstract class UserController extends Controller
{
    protected function requireUser(string $key, int $value): void
    {
        if ($this->session()->userdata($key) !== (string) $value) {
            $this->session()->sess_destroy();
            $this->redirect('sessions/login');
        }
        if ($key === 'user_type') {
            $userId = $this->session()->userdata('user_id');
            $current = $userId ? DB::selectOne('SELECT `user_type`, `user_active` FROM `ip_users` WHERE `user_id` = ?', [$userId]) : null;
            if (! $current || (int) $current->user_active !== 1 || (string) $current->user_type !== (string) $value) {
                $this->session()->sess_destroy();
                $this->redirect('sessions/login');
            }
            if ((string) $this->session()->userdata('user_type') !== (string) $current->user_type) {
                $this->session()->set_userdata('user_type', $current->user_type);
            }
        }
    }

    /** XSS_Protection_Trait::filter_input(): every POST field except the password fields through CI's xss_clean(). */
    protected function filterInput(): void
    {
        if ($this->method() !== 'post' || empty($_POST)) {
            return;
        }
        foreach ($_POST as $key => $value) {
            if (in_array($key, ['user_password', 'user_passwordv'], true)) {
                continue;
            }
            $_POST[$key] = is_array($value) ? \App\Ci\Xss::cleanArray($value) : \App\Ci\Xss::clean($value);
        }
    }
}

<?php

namespace App\Ci;

/**
 * The original's session (CI_Session, files driver) on PHP's native session: the cookie `ip_session` with the original's
 * attributes, strict ids, the cookie sent again on AJAX requests, the "deleted" cookie on destroy, and CodeIgniter's flash
 * and temp data kept in $_SESSION['__ci_vars'] exactly as the original keeps them.
 */
final class Session
{
    private string $cookieName;

    private int $cookieLifetime;

    private bool $cookieSecure;

    private string $samesite = 'Lax';

    private string $sidRegexp = '[0-9a-f]{40}';

    public function __construct()
    {
        $this->cookieName = (string) ip_env('SESS_COOKIE_NAME', 'ip_session');
        $this->cookieLifetime = (int) ip_env('SESS_EXPIRATION', 864000);
        $this->cookieSecure = ip_env_bool('COOKIE_SECURE', 'true');
        $this->start();
    }

    private function start(): void
    {
        ini_set('session.name', $this->cookieName);
        session_set_cookie_params([
            'lifetime' => $this->cookieLifetime,
            'path' => '/',
            'domain' => '',
            'secure' => $this->cookieSecure,
            'httponly' => true,
            'samesite' => $this->samesite,
        ]);
        ini_set('session.gc_maxlifetime', (string) $this->cookieLifetime);
        $savePath = (string) ip_env('SESS_SAVE_PATH', sys_get_temp_dir());
        session_save_path($savePath === '' ? sys_get_temp_dir() : $savePath);
        ini_set('session.use_trans_sid', '0');
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_cookies', '1');
        ini_set('session.use_only_cookies', '1');
        $this->configureSidLength();

        if (isset($_COOKIE[$this->cookieName])
            && (! is_string($_COOKIE[$this->cookieName]) || ! preg_match('#\A'.$this->sidRegexp.'\z#', $_COOKIE[$this->cookieName]))) {
            unset($_COOKIE[$this->cookieName]);
        }

        session_start();

        $ajax = strtolower((string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '')) === 'xmlhttprequest';
        if (! $ajax) {
            // sess_time_to_update = 300
            if (! isset($_SESSION['__ci_last_regenerate'])) {
                $_SESSION['__ci_last_regenerate'] = time();
            } elseif ($_SESSION['__ci_last_regenerate'] < (time() - 300)) {
                $this->sess_regenerate(ip_env_bool('SESS_REGENERATE_DESTROY', 'true'));
            }
        } elseif (isset($_COOKIE[$this->cookieName]) && $_COOKIE[$this->cookieName] === session_id()) {
            // PHP sends the session cookie only when it creates or regenerates the id; the original sends it again
            setcookie($this->cookieName, session_id(), [
                'expires' => $this->cookieLifetime ? time() + $this->cookieLifetime : 0,
                'path' => '/',
                'domain' => '',
                'secure' => $this->cookieSecure,
                'httponly' => true,
                'samesite' => $this->samesite,
            ]);
        }

        $this->initVars();
    }

    private function configureSidLength(): void
    {
        $bitsPerCharacter = (int) ini_get('session.sid_bits_per_character');
        $sidLength = (int) ini_get('session.sid_length');
        if (($bits = $sidLength * $bitsPerCharacter) < 160 && version_compare(PHP_VERSION, '8.4', '<')) {
            $sidLength += (int) ceil((160 % $bits) / $bitsPerCharacter);
            ini_set('session.sid_length', (string) $sidLength);
        }
        $chars = match ($bitsPerCharacter) {
            5 => '[0-9a-v]',
            6 => '[0-9a-zA-Z,-]',
            default => '[0-9a-f]',
        };
        $this->sidRegexp = $chars.'{'.$sidLength.'}';
    }

    private function initVars(): void
    {
        if (! empty($_SESSION['__ci_vars'])) {
            $now = time();
            foreach ($_SESSION['__ci_vars'] as $key => &$value) {
                if ($value === 'new') {
                    $_SESSION['__ci_vars'][$key] = 'old';
                } elseif ($value === 'old' || $value < $now) {
                    unset($_SESSION[$key], $_SESSION['__ci_vars'][$key]);
                }
            }
            unset($value);
            if (empty($_SESSION['__ci_vars'])) {
                unset($_SESSION['__ci_vars']);
            }
        }
    }

    public function userdata(?string $key = null)
    {
        if ($key !== null) {
            return $_SESSION[$key] ?? null;
        }

        return $_SESSION ?? [];
    }

    public function set_userdata($data, $value = null): void
    {
        if (is_array($data)) {
            foreach ($data as $k => $v) {
                $_SESSION[$k] = $v;
            }

            return;
        }
        $_SESSION[$data] = $value;
    }

    public function unset_userdata(string $key): void
    {
        unset($_SESSION[$key]);
    }

    public function flashdata(string $key)
    {
        return (isset($_SESSION['__ci_vars'], $_SESSION['__ci_vars'][$key], $_SESSION[$key]) && ! is_int($_SESSION['__ci_vars'][$key]))
            ? $_SESSION[$key]
            : null;
    }

    public function set_flashdata(string $key, $value): void
    {
        $this->set_userdata($key, $value);
        if (isset($_SESSION[$key])) {
            $_SESSION['__ci_vars'][$key] = 'new';
        }
    }

    public function mark_as_temp(string $key, int $ttl = 300): void
    {
        if (isset($_SESSION[$key])) {
            $_SESSION['__ci_vars'][$key] = time() + $ttl;
        }
    }

    public function unmark_temp(string $key): void
    {
        if (isset($_SESSION['__ci_vars'][$key]) && is_int($_SESSION['__ci_vars'][$key])) {
            unset($_SESSION['__ci_vars'][$key]);
        }
        if (empty($_SESSION['__ci_vars'])) {
            unset($_SESSION['__ci_vars']);
        }
    }

    /** session_destroy() through the original's files driver, which also sends the "deleted" cookie. */
    public function sess_destroy(): void
    {
        session_destroy();
        setcookie($this->cookieName, '', [
            'expires' => 1,
            'path' => '/',
            'domain' => '',
            'secure' => $this->cookieSecure,
            'httponly' => true,
            'samesite' => $this->samesite,
        ]);
    }

    public function sess_regenerate(bool $destroy = false): void
    {
        $_SESSION['__ci_last_regenerate'] = time();
        session_regenerate_id($destroy);
    }
}

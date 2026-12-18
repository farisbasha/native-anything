<?php

namespace App\Http\Controllers;

/**
 * Admin_Controller: an administrator (user type 1) only; the page headers it queues (sent with a displayed page only);
 * the one-time setup check; POST input through the XSS filter.
 */
abstract class AdminController extends UserController
{
    protected function boot(): void
    {
        parent::boot();
        $this->requireUser('user_type', 1);
        $this->ci->outputHeaders = [
            'Cache-Control: no-store, no-cache, must-revalidate, max-age=0',
            'Pragma: no-cache',
            'Expires: Sat, 26 Jul 1997 05:00:00 GMT',
            'Referrer-Policy: strict-origin-when-cross-origin',
            'X-Frame-Options: '.ip_env('X_FRAME_OPTIONS', 'SAMEORIGIN'),
            'X-_ip_csrf: '.$this->ci->csrfHash,
        ];
        if (ip_env_bool('ENABLE_X_CONTENT_TYPE_OPTIONS', 'true')) {
            $this->ci->outputHeaders[] = 'X-Content-Type-Options: nosniff';
        }
        $this->checkSetupSecurity();
        $this->filterInput();
    }

    private function checkSetupSecurity(): void
    {
        if ($this->session()->userdata('setup_security_checked')) {
            return;
        }
        if (! ip_env_bool('SETUP_COMPLETED') || ! ip_env_bool('DISABLE_SETUP')) {
            $this->session()->set_flashdata('alert_warning', sprintf('%s', trans('security_warning')));
        }
        $this->session()->set_userdata('setup_security_checked', true);
    }

    /** ensure_valid_post_request(): a POST with a valid CSRF field, or the "invalid request" flash and a redirect. */
    protected function ensureValidPostRequest(string $redirectUrl): void
    {
        if ($this->method() !== 'post' || ! verify_csrf_token()) {
            $this->session()->set_flashdata('alert_error', trans('invalid_request'));
            $this->redirect($redirectUrl);
        }
    }
}

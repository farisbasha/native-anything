<?php

namespace App\Http\Controllers;

use App\Ci\Ci;
use App\Ci\CiExit;
use App\Ci\CiResponse;
use App\Ci\Session;

/**
 * Base_Controller: what every controller of the original does before its method runs, in the same order (an AJAX-only
 * controller answers nothing to a plain request; a GET to a URL containing "delete" is a 404; then the session starts, the
 * settings and the language load). A method's arguments are the URL segments after it, as CodeIgniter passes them.
 */
abstract class Controller
{
    protected bool $ajaxController = false;

    protected Ci $ci;

    public function callAction($method, $parameters)
    {
        $this->ci = Ci::get();
        $this->boot();

        return $this->{$method}(...array_values($parameters));
    }

    protected function boot(): void
    {
        if ($this->ajaxController && ! $this->isAjax()) {
            throw new CiExit(CiResponse::make(''));
        }
        if (mb_strstr(current_url(), 'delete') && $this->method() !== 'post') {
            throw CiExit::notFound();
        }
        $this->ci->session = new Session;
        $this->ci->loadSettings();
        $this->ci->loadLanguage();
    }

    protected function isAjax(): bool
    {
        return strtolower((string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '')) === 'xmlhttprequest';
    }

    protected function method(): string
    {
        return strtolower((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    }

    /** $this->input->post($key): the request's POST fields as the original reads them ($_POST, after its CSRF check). */
    protected function post(?string $key = null)
    {
        return $key === null ? $_POST : ($_POST[$key] ?? null);
    }

    protected function session(): Session
    {
        return $this->ci->session;
    }

    protected function redirect(string $uri): never
    {
        throw CiExit::redirect($uri);
    }

    protected function show404(): never
    {
        throw CiExit::notFound();
    }

    protected function showError(string $message, int $status): never
    {
        throw CiExit::error('An Error Was Encountered', $message, $status);
    }

    /** CI_Output::_display(): the page with the headers the controller queued. */
    protected function display(string $html): CiResponse
    {
        $lines = [];
        foreach ($this->ci->outputHeaders as $line) {
            $lines[] = $line;
        }

        return CiResponse::make($html, 200, $lines);
    }

    /**
     * A controller's own `echo` (json_encode_ajax() and the like): PHP sends the response's headers with the first byte, before
     * CI_Output::_display() runs, so with output_buffering off (the PHP image of both sides) the headers the controller queued with
     * set_header() are never sent; only the session's and PHP's own are.
     */
    protected function echoed(string $out): CiResponse
    {
        return CiResponse::make($out, 200, ini_get('output_buffering') ? $this->ci->outputHeaders : []);
    }

    /** Layout::buffer('content', $view) then Layout::render($layout) */
    protected function render(string $view, array $data = [], string $layout = 'layout.layout'): CiResponse
    {
        $data['content'] = view($view, $data)->render();

        return $this->display(view($layout, $data)->render());
    }
}

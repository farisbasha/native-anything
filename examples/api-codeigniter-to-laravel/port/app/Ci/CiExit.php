<?php

namespace App\Ci;

use RuntimeException;

/** The original's exit() after redirect(), show_404() and show_error(): the response is final, queued headers are dropped. */
final class CiExit extends RuntimeException
{
    public function __construct(public readonly CiResponse $response)
    {
        parent::__construct('exit');
    }

    /** redirect(): 307 to a GET, 303 to anything else (HTTP/1.1), Location from site_url(). */
    public static function redirect(string $uri): self
    {
        if (! preg_match('#^(\w+:)?//#i', $uri)) {
            $uri = site_url($uri);
        }
        $code = (($_SERVER['SERVER_PROTOCOL'] ?? '') === 'HTTP/1.1')
            ? (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' ? 303 : 307)
            : 302;

        return new self(CiResponse::make('', $code, ['Location: '.$uri]));
    }

    /** CI_Exceptions::show_404(). */
    public static function notFound(): self
    {
        return self::error('404 Page Not Found', 'The page you requested was not found.', 404, 'error_404');
    }

    /** show_error($message, $status) with the heading "An Error Was Encountered". */
    public static function error(string $heading, string $message, int $status, string $template = 'error_general'): self
    {
        $html = view('errors.'.$template, ['heading' => $heading, 'message' => '<p>'.$message.'</p>'])->render();

        return new self(CiResponse::make($html, $status));
    }
}

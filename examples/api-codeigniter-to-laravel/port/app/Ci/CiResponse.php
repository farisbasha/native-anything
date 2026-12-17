<?php

namespace App\Ci;

use Symfony\Component\HttpFoundation\Response;

/**
 * A response sent the way the original sends one: every header goes out through PHP's own header() and setcookie() in the
 * order the original calls them (the CSRF cookie, then the session's cookies and cache headers, then the headers the
 * controller queued), and PHP's default Content-Type. Symfony's header bag (its default Cache-Control and Date) is not sent.
 */
final class CiResponse extends Response
{
    /** @var list<string> */
    private array $lines = [];

    /** @param list<string> $lines */
    public static function make(string $content, int $status = 200, array $lines = []): self
    {
        $response = new self($content, $status);
        $response->lines = $lines;

        return $response;
    }

    public static function from(Response $response): self
    {
        if ($response instanceof self) {
            return $response;
        }
        $lines = [];
        if ($response->headers->has('Location')) {
            $lines[] = 'Location: '.$response->headers->get('Location');
        }

        return self::make((string) $response->getContent(), $response->getStatusCode(), $lines);
    }

    public function sendHeaders(?int $statusCode = null): static
    {
        if (headers_sent()) {
            return $this;
        }
        foreach ($this->lines as $line) {
            header($line, true);
        }
        http_response_code($statusCode ?? $this->statusCode);

        return $this;
    }
}

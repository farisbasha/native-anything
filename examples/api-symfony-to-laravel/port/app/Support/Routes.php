<?php

namespace App\Support;

/**
 * URL generation with the original's route names and paths (Symfony's UrlGenerator rules): the `_locale` of the current
 * request is used unless one is given; a trailing parameter equal to its default is left out (`homepage` in English is "/");
 * parameters that are not in the path and differ from the route's defaults become the query string (RFC 3986, with the
 * characters Symfony leaves readable). Laravel's `route()` cannot write the original's trailing slashes ("/en/blog/").
 */
final class Routes
{
    /** name => [path template, defaults] (config/routes.yaml and the #[Route] attributes of src/Controller) */
    public const ROUTES = [
        'homepage' => ['/{_locale}', ['_locale' => 'en']],
        'blog_index' => ['/{_locale}/blog/', ['page' => '1', '_format' => 'html']],
        'blog_rss' => ['/{_locale}/blog/rss.xml', ['page' => '1', '_format' => 'xml']],
        'blog_index_paginated' => ['/{_locale}/blog/page/{page}', ['_format' => 'html']],
        'blog_post' => ['/{_locale}/blog/posts/{slug}', []],
        'comment_new' => ['/{_locale}/blog/comment/{postSlug}/new', []],
        'blog_search' => ['/{_locale}/blog/search', []],
        'security_login' => ['/{_locale}/login', []],
        'admin_index' => ['/{_locale}/admin/post/', []],
        'admin_post_index' => ['/{_locale}/admin/post/', []],
        'admin_post_new' => ['/{_locale}/admin/post/new', []],
        'admin_post_show' => ['/{_locale}/admin/post/{id}', []],
        'admin_post_edit' => ['/{_locale}/admin/post/{id}/edit', []],
        'admin_post_delete' => ['/{_locale}/admin/post/{id}/delete', []],
        'user_edit' => ['/{_locale}/profile/edit', []],
        'user_change_password' => ['/{_locale}/profile/change-password', []],
        'ux_live_component' => ['/{_locale}/_components/{_live_component}', []],
        '_logout_main' => ['/logout', []],
    ];

    private const DECODED = ['%2F' => '/', '%252F' => '%2F', '%3F' => '?', '%40' => '@', '%3A' => ':', '%21' => '!', '%3B' => ';', '%2C' => ',', '%2A' => '*'];

    public static function generate(string $name, array $params = []): string
    {
        [$template, $defaults] = self::ROUTES[$name] ?? throw new \InvalidArgumentException("Unknown route {$name}");
        if (str_contains($template, '{_locale}')) {
            $params += ['_locale' => Context::get()->routeParams['_locale'] ?? app()->getLocale()];
        }
        preg_match_all('/\{(\w+)\}/', $template, $m);
        $vars = $m[1];
        $path = $template;
        // a trailing variable equal to its default is optional and left out (Symfony keeps the slash before it out too)
        $last = end($vars);
        if ($last && str_ends_with($template, '{'.$last.'}') && array_key_exists($last, $defaults)
            && (string) ($params[$last] ?? $defaults[$last]) === (string) $defaults[$last]) {
            $path = substr($template, 0, -strlen('{'.$last.'}'));
            $path = '/' === $path ? '/' : rtrim($path, '/');
        }
        foreach ($vars as $v) {
            $path = str_replace('{'.$v.'}', rawurlencode((string) ($params[$v] ?? $defaults[$v] ?? '')), $path);
        }
        $extra = array_diff_key($params, array_flip($vars));
        foreach ($extra as $k => $v) {
            if (array_key_exists($k, $defaults) && (string) $defaults[$k] === (string) $v) {
                unset($extra[$k]);
            }
        }
        if ($extra && $query = http_build_query($extra, '', '&', PHP_QUERY_RFC3986)) {
            $path .= '?'.strtr($query, self::DECODED);
        }

        return $path;
    }
}

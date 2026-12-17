<?php

namespace App\Http\Controllers;

use App\Support\Posts;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * The search box: src/Twig/Components/BlogSearchComponent.php, a Symfony UX Live Component. The page and the re-render
 * requests keep the wire format the component's JavaScript (live_controller.js, served from the original's assets) expects:
 * props in `data-live-props-value` signed with an HMAC-SHA256 `@checksum` (application secret, keys sorted), re-render by POST
 * with a `data` field and the `Accept: application/vnd.live-component+html` header, the new HTML as the answer.
 * The component id is the one Symfony derives from the template position; there is no such thing in Blade, so the original's
 * value is kept.
 */
class LiveComponentController
{
    private const ID = 'live-2021304516-0';
    private const MEDIA = 'application/vnd.live-component+html';

    public static function renderSearch(string $query): string
    {
        return self::html($query, false);
    }

    public function render(Request $request, string $_locale, string $_live_component)
    {
        // the original answers these from a request listener, before any controller
        \App\Support\Context::get()->controllerRan = false;
        if (! in_array(self::MEDIA, $request->getAcceptableContentTypes(), true) || 'blog_search' !== $_live_component) {
            throw new NotFoundHttpException();
        }
        $data = json_decode((string) $request->request->get('data', '{}'), true) ?: [];
        $props = (array) ($data['props'] ?? []);
        $sent = $props['@checksum'] ?? null;
        unset($props['@checksum']);
        if (! is_string($sent) || ! hash_equals(self::checksum($props), $sent)) {
            throw new BadRequestHttpException('Invalid checksum sent when updating the live component.');
        }
        $query = (string) ($props['query'] ?? '');
        if (array_key_exists('query', (array) ($data['updated'] ?? []))) {
            $query = (string) $data['updated']['query'];
        }

        return response(self::html($query, true))->header('Content-Type', self::MEDIA);
    }

    private static function html(string $query, bool $rerender): string
    {
        $props = ['query' => $query, '@attributes' => ['id' => self::ID]];
        $props['@checksum'] = self::checksum($props);
        $json = htmlspecialchars(json_encode($props), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $url = path('ux_live_component', ['_live_component' => 'blog_search']);
        $attributes = $rerender
            ? ' id="'.self::ID.'" data-controller="live" data-live-name-value="blog_search" data-live-url-value="'.$url.'" data-live-props-value="'.$json.'"'
            : ' data-controller="live" data-live-name-value="blog_search" data-live-url-value="'.$url.'" id="'.self::ID.'" data-live-props-value="'.$json.'"';

        return view('components.blog_search', ['attributes' => $attributes, 'query' => $query, 'posts' => Posts::findBySearchQuery($query)])->render();
    }

    private static function checksum(array $props): string
    {
        self::ksortRecursive($props);

        return base64_encode(hash_hmac('sha256', json_encode($props), config('demo.secret'), true));
    }

    private static function ksortRecursive(array &$a): void
    {
        ksort($a);
        foreach ($a as &$v) {
            if (is_array($v)) {
                self::ksortRecursive($v);
            }
        }
    }
}

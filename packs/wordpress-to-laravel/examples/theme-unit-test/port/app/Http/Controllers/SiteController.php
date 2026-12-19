<?php

namespace App\Http\Controllers;

use App\Wp\Content;
use App\Wp\Feeds;
use App\Wp\Resolver;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as BaseResponse;

/**
 * Answers every address the way WordPress answered it: the page (200), a 301 with WordPress's absolute Location and an empty
 * body, a feed, a sitemap, robots.txt, or the theme's 404 page with status 404. GPL-2.0-or-later, see LICENSE.
 */
class SiteController
{
    private const HTML = 'text/html; charset=UTF-8';

    public function __invoke(Request $request): BaseResponse
    {
        // the raw request target: percent-encoding and the trailing slash as the visitor sent them (rule routes.01)
        $target = (string) $request->server('REQUEST_URI', '/');
        [$raw, $q] = array_pad(explode('?', $target, 2), 2, '');
        $r = Resolver::resolve($raw, $q);
        if (! empty($r['nocache'])) {
            $request->attributes->set('wp.nocache', true);
        }

        if ($r['kind'] === 'redirect') {
            // WordPress's 301 has an empty body; redirect() would answer 302 with an HTML page (rule http.04)
            $location = preg_match('/^https?:/', $r['location']) ? $r['location'] : Content::origin().$r['location'];

            return new Response('', 301, ['Location' => $location, 'Content-Type' => self::HTML]);
        }
        if ($r['kind'] === 'feed') {
            [$body, $type, $build] = Feeds::feed($r['feed'], $target);
            $headers = ['Content-Type' => "$type; charset=UTF-8"];
            if (empty($r['nocache'])) {
                // WordPress's conditional-GET headers of a feed (WP::send_headers): not compared by the proof, kept for clients
                $modified = gmdate('D, d M Y H:i:s', strtotime($build.' UTC')).' GMT';
                $headers['Last-Modified'] = $modified;
                $headers['ETag'] = '"'.md5($modified).'"';
            }

            return new Response($body, 200, $headers);
        }
        if ($r['kind'] === 'sitemap') {
            $xml = Feeds::sitemap($r['name']);
            if ($xml !== null) {
                return new Response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
            }
            $r = ['kind' => 'notfound'];
        }
        if ($r['kind'] === 'robots') {
            return new Response(Feeds::robots(), 200, ['Content-Type' => 'text/plain; charset=utf-8']);
        }
        if ($r['kind'] === 'notfound') {
            $request->attributes->set('wp.nocache', true);

            return new Response(view('document', ['route' => $r])->render(), 404, ['Content-Type' => self::HTML]);
        }

        return new Response(view('document', ['route' => $r])->render(), 200, ['Content-Type' => self::HTML]);
    }
}

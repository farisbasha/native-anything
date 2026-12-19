{{-- The page shell of every HTML answer (the theme's header.php and footer.php around the template): <html>, <head> (title,
links, WordPress's and the theme's CSS) and <body class>. Every line is trimmed and joined when the view is compiled (rule
blade.01). GPL-2.0-or-later, see LICENSE. --}}
@php
    $h = \App\Wp\Head::of($route);
    $origin = \App\Wp\Content::origin();
    $front = $route['kind'] === 'list' && $route['listing']['kind'] === 'home' && $route['paged'] === 1;
    $search = $route['kind'] === 'list' && $route['listing']['kind'] === 'search';
    $theme = $origin.'/wp-content/themes/twentytwentyone';
@endphp
<!DOCTYPE html>
<html lang="en-US">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{{ $h['title'] }}</title>
<meta name="robots" content="{{ $search ? 'noindex, follow, max-image-preview:large' : 'max-image-preview:large' }}">
@foreach ($h['links'] as $l)
<link {!! \App\Wp\Theme::attrs($l) !!}>
@endforeach
@foreach (\App\Wp\Styles::of($route) as $s)
<style id="{{ $s['id'] }}-inline-css">{!! $s['css'] !!}</style>
@endforeach
<link rel="stylesheet" id="twenty-twenty-one-style-css" href="{{ $theme }}/style.css?ver=2.9" media="all">
<link rel="stylesheet" id="twenty-twenty-one-print-style-css" href="{{ $theme }}/assets/css/print.css?ver=2.9" media="print">
<script defer id="twenty-twenty-one-primary-navigation-script-js" src="{{ $theme }}/assets/js/primary-navigation.js?ver=2.9"></script>
</head>
<body class="{{ $h['bodyClass'] }}">
<div id="page" class="site">
<a class="skip-link screen-reader-text" href="#content">Skip to content</a>
@include('parts.site-header', ['frontPage' => $front, 'current' => $route['kind'] === 'single' ? $route['post'] : null])
<div id="content" class="site-content">
<div id="primary" class="content-area">
<main id="main" class="site-main">
@include('main', ['route' => $route])
</main>
</div>
</div>
@include('parts.widgets', ['currentTerm' => $route['kind'] === 'list' && $route['listing']['kind'] === 'term' ? $route['listing']['term']['id'] : null])
@include('parts.site-footer', ['frontPage' => $front])
</div>
<script>document.body.classList.remove('no-js');</script>
<script id="twenty-twenty-one-responsive-embeds-script-js" src="{{ $theme }}/assets/js/responsive-embeds.js?ver=2.9"></script>
</body>
</html>

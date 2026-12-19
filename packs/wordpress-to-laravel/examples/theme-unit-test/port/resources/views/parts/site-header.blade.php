{{-- template-parts/header/site-header.php, site-branding.php and site-nav.php. GPL-2.0-or-later, see LICENSE. --}}
@php $s = \App\Wp\Content::site()['site']; @endphp
<header id="masthead" class="site-header has-title-and-tagline has-menu">
<div class="site-branding">
@if ($frontPage)
<h1 class="site-title">{{ $s['name'] }}</h1>
@else
<p class="site-title"><a href="{{ \App\Wp\Content::url('/') }}" rel="home">{{ $s['name'] }}</a></p>
@endif
<p class="site-description">{{ $s['description'] }}</p>
</div>
<nav id="site-navigation" class="primary-navigation" aria-label="Primary menu">
<div class="menu-button-container">
<button id="primary-mobile-menu" class="button" aria-controls="primary-menu-list" aria-expanded="false">
<span class="dropdown-icon open">Menu {!! \App\Wp\Theme::icon('menu') !!}</span>
<span class="dropdown-icon close">Close {!! \App\Wp\Theme::icon('close') !!}</span>
</button>
</div>
<div class="primary-menu-container">
<ul id="primary-menu-list" class="menu-wrapper">
@php
    $items = \App\Wp\Theme::menu('primary');
    $classes = \App\Wp\Theme::menuClasses($items, $current);
@endphp
@include('parts.menu-items', ['items' => $items, 'classes' => $classes, 'parent' => 0, 'depth' => 0])
</ul>
</div>
</nav>
</header>

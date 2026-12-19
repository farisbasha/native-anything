{{-- footer.php: the footer menu with the theme's social icons, and the site info. GPL-2.0-or-later, see LICENSE. --}}
@php $footer = \App\Wp\Theme::menu('footer'); $name = \App\Wp\Content::site()['site']['name']; @endphp
<footer id="colophon" class="site-footer">
@if ($footer)
<nav aria-label="Secondary menu" class="footer-navigation">
<ul class="footer-navigation-wrapper">
@foreach ($footer as $it)
<li id="menu-item-{{ $it['id'] }}" class="menu-item menu-item-type-{{ $it['type'] }} menu-item-object-{{ $it['object'] }} menu-item-{{ $it['id'] }}"><a href="{{ $it['url'] }}">{!! \App\Wp\Theme::socialSvg($it['url']) !!}<span class="screen-reader-text">{!! $it['title'] !!}</span></a></li>
@endforeach
</ul>
</nav>
@endif
<div class="site-info">
<div class="site-name">
@if ($frontPage)
{{ $name }}
@else
<a href="{{ \App\Wp\Content::url('/') }}">{{ $name }}</a>
@endif
</div>
<div class="powered-by">Proudly powered by <a href="https://wordpress.org/">WordPress</a>.</div>
</div>
</footer>

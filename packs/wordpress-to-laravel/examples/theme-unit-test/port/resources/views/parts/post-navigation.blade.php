{{-- the_post_navigation() as single.php calls it. GPL-2.0-or-later, see LICENSE. --}}
@php [$older, $newer] = \App\Wp\Theme::neighbours($post); @endphp
@if ($older || $newer)
<nav class="navigation post-navigation" aria-label="Posts">
<h2 class="screen-reader-text">Post navigation</h2>
<div class="nav-links">
@if ($older)
<div class="nav-previous"><a href="{{ \App\Wp\Content::url($older['path'] ?? '/') }}" rel="prev"><p class="meta-nav">{!! \App\Wp\Theme::icon('arrow_left') !!}Previous post</p><p class="post-title">{!! \App\Wp\Theme::navTitle($older, 'Previous Post') !!}</p></a></div>
@endif
@if ($newer)
<div class="nav-next"><a href="{{ \App\Wp\Content::url($newer['path'] ?? '/') }}" rel="next"><p class="meta-nav">Next post{!! \App\Wp\Theme::icon('arrow_right') !!}</p><p class="post-title">{!! \App\Wp\Theme::navTitle($newer, 'Next Post') !!}</p></a></div>
@endif
</div>
</nav>
@endif

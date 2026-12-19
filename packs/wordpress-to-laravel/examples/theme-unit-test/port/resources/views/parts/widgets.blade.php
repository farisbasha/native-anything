{{-- template-parts/footer/footer-widgets.php: the five block widgets of the site, built from the content with the markup of
WordPress's core blocks (search, latest posts, latest comments, archives, categories). GPL-2.0-or-later, see LICENSE. --}}
@php $w = \App\Wp\Theme::widgets(); $url = fn ($p) => \App\Wp\Content::url($p); @endphp
<aside class="widget-area">
<section id="block-2" class="widget widget_block widget_search">
<form role="search" method="get" action="{{ $url('/') }}" class="wp-block-search__button-outside wp-block-search__text-button wp-block-search">
<label class="wp-block-search__label" for="wp-block-search__input-1">Search</label>
<div class="wp-block-search__inside-wrapper">
<input class="wp-block-search__input" id="wp-block-search__input-1" placeholder="" value="" type="search" name="s" required>
<button aria-label="Search" class="wp-block-search__button wp-element-button" type="submit">Search</button>
</div>
</form>
</section>
<section id="block-3" class="widget widget_block">
<div class="wp-block-group">
<div class="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
<h2 class="wp-block-heading">Recent Posts</h2>
<ul class="wp-block-latest-posts__list wp-block-latest-posts is-layout-flow wp-block-latest-posts-is-layout-flow">
@foreach ($w['recent'] as $p)
<li><a class="wp-block-latest-posts__post-title" href="{{ $url($p['path'] ?? '/') }}">{!! $p['title'] !!}</a></li>
@endforeach
</ul>
</div>
</div>
</section>
<section id="block-4" class="widget widget_block">
<div class="wp-block-group">
<div class="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
<h2 class="wp-block-heading">Recent Comments</h2>
<ol class="wp-block-latest-comments">
@foreach ($w['comments'] as $c)
@php $p = \App\Wp\Site::post($c['post']); @endphp
<li class="wp-block-latest-comments__comment">
<article>
<footer class="wp-block-latest-comments__comment-meta">
@if ($c['authorUrl'])
<a class="wp-block-latest-comments__comment-author" href="{{ $c['authorUrl'] }}">{{ $c['author'] }}</a>
@else
<span class="wp-block-latest-comments__comment-author">{{ $c['author'] }}</span>
@endif
{{ ' on ' }}<a class="wp-block-latest-comments__comment-link" href="{{ $url($p['path'].'#comment-'.$c['id']) }}">{!! $p['title'] !!}</a>
</footer>
</article>
</li>
@endforeach
</ol>
</div>
</div>
</section>
<section id="block-5" class="widget widget_block">
<div class="wp-block-group">
<div class="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
<h2 class="wp-block-heading">Archives</h2>
<ul class="wp-block-archives-list wp-block-archives">
@foreach ($w['months'] as $m)
<li><a href="{{ $url('/'.str_replace('-', '/', $m).'/') }}">{{ \App\Wp\Dates::month(substr($m, 0, 4), substr($m, 5, 2)) }}</a></li>
@endforeach
</ul>
</div>
</div>
</section>
<section id="block-6" class="widget widget_block">
<div class="wp-block-group">
<div class="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
<h2 class="wp-block-heading">Categories</h2>
<ul class="wp-block-categories-list wp-block-categories-taxonomy-category wp-block-categories">
@foreach ($w['cats'] as $t)
<li class="{{ \App\Wp\Theme::catClass($t['id'], $currentTerm) }}"><a href="{{ $url($t['path']) }}">{{ $t['name'] }}</a></li>
@endforeach
</ul>
</div>
</div>
</section>
</aside>

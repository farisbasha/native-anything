{{-- single.php and page.php: template-parts/content/content-single.php and content-page.php, the author bio, comments.php and
the post navigation. GPL-2.0-or-later, see LICENSE. --}}
@php
    $author = \App\Wp\Site::author($post['author']);
    $isPost = $post['type'] === 'post';
    $bio = $author && $author['description'];
@endphp
<article id="post-{{ $post['id'] }}" class="{{ \App\Wp\Theme::postClass($post) }}">
<header class="entry-header alignwide">
<h1 class="entry-title">{!! $post['title'] !!}</h1>
@include('parts.post-thumbnail', ['post' => $post, 'singular' => true, 'first' => true, 'lazy' => false])
</header>
<div class="entry-content">{!! ($post['pages'][$page - 1] ?? '').\App\Wp\Theme::pageLinks($post, $page) !!}</div>
@if ($isPost)
<footer class="entry-footer default-max-width">
<div class="posted-by">
@include('parts.posted-on', ['post' => $post])
@if ($author && ! $bio)
<span class="byline">By <a href="{{ \App\Wp\Content::url($author['path']) }}" rel="author">{{ $author['displayName'] }}</a></span>
@endif
</div>
@include('parts.taxonomies', ['post' => $post])
</footer>
@endif
@if ($isPost && $bio)
<div class="author-bio ">
<div class="author-bio-content">
<h2 class="author-title">By {{ $author['displayName'] }}</h2>
<p class="author-description"> {{ $author['description'] }}</p>
<a class="author-link" href="{{ \App\Wp\Content::url($author['path']) }}" rel="author">View all of {{ $author['displayName'] }}'s posts.</a>
</div>
</div>
@endif
</article>
@include('parts.comments', ['post' => $post])
@if ($isPost)
@include('parts.post-navigation', ['post' => $post])
@endif

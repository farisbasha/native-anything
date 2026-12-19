{{-- template-parts/content/content-excerpt.php with the excerpt part of the post's format. imageIndex: how many images the page
showed before this post's: WordPress loads the first three eagerly, the first with fetchpriority="high". GPL-2.0-or-later,
see LICENSE. --}}
@php
    $titled = ! in_array($post['format'], ['aside', 'status'], true);
    $href = \App\Wp\Content::url($post['path'] ?? '/');
@endphp
<article id="post-{{ $post['id'] }}" class="{{ \App\Wp\Theme::postClass($post, $home) }}">
@if ($titled)
<header class="entry-header">
<h2 class="entry-title default-max-width"><a href="{{ $href }}">{!! $post['title'] !!}</a></h2>
@include('parts.post-thumbnail', ['post' => $post, 'singular' => false, 'first' => $imageIndex === 0, 'lazy' => $imageIndex >= 3])
</header>
@endif
<div class="entry-content">{!! \App\Wp\Theme::listingContent($post) !!}</div>
<footer class="entry-footer default-max-width">
@if ($post['type'] === 'post')
@if ($post['sticky'])
<p>Featured post</p>
@endif
@if (! $titled)
<p><a href="{{ $href }}">Continue reading <span class="screen-reader-text">{!! $post['title'] !!}</span></a></p>
@endif
@include('parts.posted-on', ['post' => $post])
@include('parts.taxonomies', ['post' => $post])
@endif
</footer>
</article>

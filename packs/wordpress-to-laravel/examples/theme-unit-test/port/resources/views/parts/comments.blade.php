{{-- comments.php: the read-only comment list (comments are closed on this site). GPL-2.0-or-later, see LICENSE. --}}
@php $tree = \App\Wp\Theme::commentTree($post); @endphp
@if (! $post['protected'] && ($tree['count'] > 0 || $post['commentStatus'] === 'open'))
<div id="comments" class="comments-area default-max-width {{ '' }}">
@if ($tree['count'] > 0)
<h2 class="comments-title">{{ $tree['count'] === 1 ? '1 comment' : $tree['count'].' comments' }}</h2>
<ol class="comment-list">
@include('parts.comment-rows', ['rows' => $tree['rows'], 'post' => $post])
</ol>
@endif
@if ($post['commentStatus'] !== 'open')
<p class="no-comments">Comments are closed.</p>
@endif
</div>
@endif

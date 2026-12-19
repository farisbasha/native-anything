{{-- Walker_Comment (html5): one <li> per comment, replies in <ol class="children">. GPL-2.0-or-later, see LICENSE. --}}
@foreach ($rows as $row)
@php $c = $row['c']; @endphp
@if ($c['type'] === 'pingback' || $c['type'] === 'trackback')
<li id="comment-{{ $c['id'] }}" class="{{ $row['class'] }}"><div class="comment-body">Pingback: @if ($c['authorUrl'])<a href="{{ $c['authorUrl'] }}" class="url" rel="ugc external nofollow">{!! $c['author'] !!}</a>@else{{ $c['author'] }}@endif{{ ' ' }}</div></li>
@else
<li id="comment-{{ $c['id'] }}" class="{{ $row['class'] }}">
<article id="div-comment-{{ $c['id'] }}" class="comment-body">
<footer class="comment-meta">
<div class="comment-author vcard"><b class="fn">@if ($c['authorUrl'])<a href="{{ $c['authorUrl'] }}" class="url" rel="ugc external nofollow">{{ $c['author'] }}</a>@else{{ $c['author'] }}@endif</b> <span class="says">says:</span></div>
<div class="comment-metadata"><a href="{{ \App\Wp\Content::url($post['path'].'#comment-'.$c['id']) }}"><time datetime="{{ \App\Wp\Dates::iso($c['date']) }}">{{ \App\Wp\Dates::date($c['date']).' at '.\App\Wp\Dates::time($c['date']) }}</time></a></div>
</footer>
<div class="comment-content">{!! $c['content'] !!}</div>
</article>
@if ($row['children'])
<ol class="children">
@include('parts.comment-rows', ['rows' => $row['children'], 'post' => $post])
</ol>
@endif
</li>
@endif
@endforeach

@php($current = request()->query('tag'))
@if ($post->tags->isNotEmpty())
    <p class="post-tags">
        @foreach ($post->tags as $tag)
            <a href="{{ path('blog_index', ['tag' => $tag->name === $current ? null : $tag->name]) }}"
               class="badge badge-{{ $tag->name === $current ? 'success' : 'secondary' }}"
            >
                {!! icon('tabler:tag', ['style' => 'top: 0']) !!} {{ $tag->name }}
            </a>
        @endforeach
    </p>
@endif

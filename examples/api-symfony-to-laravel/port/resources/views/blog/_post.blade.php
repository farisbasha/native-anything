<article class="post">
    <h2>
        <a href="{{ path('blog_post', ['slug' => $post->slug]) }}">
            {{ $post->title }}
        </a>
    </h2>

    <p class="post-metadata">
        <span class="metadata">{!! icon('tabler:calendar-month') !!} {{ format_datetime($post->published_at, 'long', 'medium', '', 'UTC') }}</span>
        <span class="metadata">{!! icon('tabler:user') !!} {{ $post->author->full_name }}</span>
    </p>

    <p>{{ $post->summary }}</p>

    {!! view('blog._post_tags', ['post' => $post])->render() !!}
</article>

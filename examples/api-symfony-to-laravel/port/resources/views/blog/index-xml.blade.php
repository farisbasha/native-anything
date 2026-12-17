{!! '<'.'?xml version="1.0" encoding="UTF-8" ?'.'>' !!}
<rss version="2.0">
    <channel>
        <title>{{ t('rss.title') }}</title>
        <description>{{ t('rss.description') }}</description>
        <pubDate>{{ (new DateTimeImmutable('now', new DateTimeZone('GMT')))->format('r') }}</pubDate>
        <lastBuildDate>{{ ($paginator->results->last()?->published_at ?? new DateTimeImmutable('now'))->setTimezone(new DateTimeZone('GMT'))->format('r') }}</lastBuildDate>
        <link>{{ url_abs('blog_index') }}</link>
        <language>{{ app()->getLocale() }}</language>

        @foreach ($paginator->results as $post)
            <item>
                <title>{{ $post->title }}</title>
                <description>{{ $post->summary }}</description>
                <link>{{ url_abs('blog_post', ['slug' => $post->slug]) }}</link>
                <guid>{{ url_abs('blog_post', ['slug' => $post->slug]) }}</guid>
                <pubDate>{{ $post->published_at->setTimezone(new DateTimeZone('GMT'))->format('r') }}</pubDate>
                <author>{{ $post->author->email }}</author>
                @foreach ($post->tags as $tag)
                    <category>{{ $tag->name }}</category>
                @endforeach
            </item>
        @endforeach
    </channel>
</rss>

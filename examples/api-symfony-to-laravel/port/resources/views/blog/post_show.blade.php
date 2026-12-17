@extends('base')

@section('body_id', 'blog_post_show')

@section('main')
    <h1>{{ $post->title }}</h1>

    <p class="post-metadata">
        <span class="metadata">{!! icon('tabler:calendar-month') !!} {{ format_datetime($post->published_at, 'long', 'medium', '', 'UTC') }}</span>
        <span class="metadata">{!! icon('tabler:user') !!} {{ $post->author->full_name }}</span>
    </p>

    {!! markdown_html($post->content) !!}

    {!! view('blog._post_tags', ['post' => $post])->render() !!}

    <div id="post-add-comment" class="well">
                @if (is_granted('IS_AUTHENTICATED_FULLY'))
                        {!! app(\App\Http\Controllers\BlogController::class)->commentForm($post) !!}
        @else
            <p>
                <a class="btn btn-success" href="{{ path('security_login', ['redirect_to' => request()->getPathInfo()]) }}">
                    {!! icon('tabler:login') !!} {{ t('action.sign_in') }}
                </a>
                {{ t('post.to_publish_a_comment') }}
            </p>
        @endif
    </div>

    <h3>
        {!! icon('tabler:messages') !!} {{ t('post.num_comments', ['count' => $post->comments->count()]) }}
    </h3>

    @forelse ($post->comments as $comment)
        <div class="row post-comment">
            <a name="comment_{{ $comment->id }}"></a>
            <h4 class="col-sm-3">
                <strong>{{ $comment->author->full_name }}</strong> {{ t('post.commented_on') }}
                                <strong>{{ format_datetime($comment->published_at, 'medium', 'short', '', 'UTC') }}</strong>
            </h4>
            <div class="col-sm-9">
                {!! markdown_html($comment->content) !!}
            </div>
        </div>
    @empty
        <div class="post-comment">
            <p>{{ t('post.no_comments') }}</p>
        </div>
    @endforelse
@endsection

@section('sidebar')
    @if (is_granted('edit', $post))
        <div class="section">
            <a class="btn btn-lg btn-block btn-success" href="{{ path('admin_post_edit', ['id' => $post->id]) }}">
                {!! icon('tabler:pencil') !!} {{ t('action.edit_post') }}
            </a>
        </div>
    @endif

        @parent


    {!! show_source_code() !!}
    {!! view('blog._rss')->render() !!}
@endsection

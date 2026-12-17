@extends('admin.layout')

@section('body_id', 'admin_post_show')

@section('main')
    <h1>{{ $post->title }}</h1>

    <p class="post-metadata">
        <span class="metadata">{!! icon('tabler:calendar-month') !!} {{ format_datetime($post->published_at, 'long', 'medium', '', 'UTC') }}</span>
        <span class="metadata">{!! icon('tabler:user') !!} {{ $post->author->full_name }}</span>
    </p>

    <div class="bg-body-tertiary mb-3 p-3 rounded">
        <p class="mb-0"><strong>{{ t('label.summary') }}</strong>: {{ $post->summary }}</p>
    </div>

    {!! markdown_html($post->content) !!}

    {!! view('blog._post_tags', ['post' => $post])->render() !!}
@endsection

@section('sidebar')
    <div class="section">
        <a href="{{ path('admin_post_edit', ['id' => $post->id]) }}" class="btn btn-lg btn-block btn-success">
            {!! icon('tabler:pencil') !!} {{ t('action.edit_contents') }}
        </a>
    </div>

    <div class="section">
        {!! view('admin.blog._delete_form', ['post' => $post])->render() !!}
    </div>

    @parent


    {!! show_source_code() !!}
@endsection

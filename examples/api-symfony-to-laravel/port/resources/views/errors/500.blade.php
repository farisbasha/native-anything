@extends('base')

@section('body_id', 'error')

@section('main')
    <h1 class="text-danger">{{ t('http_error.name', ['status_code' => 500]) }}</h1>

    <p class="lead">
        {{ t('http_error_500.description') }}
    </p>
    <p>
        {!! t('http_error_500.suggestion', ['url' => path('blog_index')]) !!}
    </p>
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

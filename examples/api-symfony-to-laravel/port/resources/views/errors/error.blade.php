@extends('base')

@section('body_id', 'error')

@section('main')
    <h1 class="text-danger">{{ t('http_error.name', ['status_code' => $status_code]) }}</h1>

    <p class="lead">
        {{ t('http_error.description', ['status_code' => $status_code]) }}
    </p>
    <p>
        {!! t('http_error.suggestion', ['url' => path('blog_index')]) !!}
    </p>
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

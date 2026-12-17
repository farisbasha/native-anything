@extends('base')

@section('body_id', 'error')

@section('main')
    <h1 class="text-danger">{!! icon('tabler:lock') !!} {{ t('http_error.name', ['status_code' => 403]) }}</h1>

    <p class="lead">
        {{ t('http_error_403.description') }}
    </p>
    <p>
        {{ t('http_error_403.suggestion') }}
    </p>
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

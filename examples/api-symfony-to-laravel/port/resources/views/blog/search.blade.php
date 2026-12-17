@extends('base')

@section('body_id', 'blog_search')

@section('main')
        {!! \App\Http\Controllers\LiveComponentController::renderSearch($query) !!}
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

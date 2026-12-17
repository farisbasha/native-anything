@extends('base')

@section('body_id', 'comment_form_error')

@section('main')
    <h1 class="text-danger">{{ t('title.comment_error') }}</h1>

    <div class="well">
        {!! view('blog._comment_form', ['post' => $post, 'form' => $form])->render() !!}
    </div>
@endsection

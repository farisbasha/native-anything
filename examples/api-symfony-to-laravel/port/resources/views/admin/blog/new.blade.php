@extends('admin.layout')

@section('body_id', 'admin_post_new')

@section('main')
    <h1>{{ t('title.post_new') }}</h1>

    <form name="post" method="post">
        {!! \App\Forms\Bootstrap5::row($form, 'title') !!}
        {!! \App\Forms\Bootstrap5::row($form, 'summary') !!}
        {!! \App\Forms\Bootstrap5::row($form, 'content') !!}
        {!! \App\Forms\Bootstrap5::row($form, 'publishedAt') !!}
        {!! \App\Forms\Bootstrap5::row($form, 'tags') !!}

        <button type="submit" class="btn btn-primary">
            {!! icon('tabler:save-changes') !!} {{ t('label.create_post') }}
        </button>
        <button type="submit" id="post_saveAndCreateNew" name="post[saveAndCreateNew]" class="btn btn-primary btn">{{ t('label.save_and_create_new') }}</button>
        <a href="{{ path('admin_post_index') }}" class="btn btn-link">
            {!! icon('tabler:list') !!} {{ t('action.back_to_list') }}
        </a>
    {!! $form->token() !!}</form>
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

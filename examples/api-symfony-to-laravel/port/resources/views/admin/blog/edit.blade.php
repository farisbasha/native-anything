@extends('admin.layout')

@section('body_id', 'admin_post_edit')

@section('main')
    <h1>{{ t('title.edit_post', ['id' => $post->id]) }}</h1>

    {!! view('admin.blog._form', ['form' => $form, 'button_label' => t('action.save'), 'include_back_to_home_link' => true])->render() !!}
@endsection

@section('sidebar')
    <div class="section">
        <a href="{{ path('admin_post_show', ['id' => $post->id]) }}" class="btn btn-lg btn-block btn-success">
            {!! icon('tabler:eye') !!} {{ t('action.show_post') }}
        </a>
    </div>

    <div class="section actions">
        {!! view('admin.blog._delete_form', ['post' => $post])->render() !!}
    </div>

    @parent


    {!! show_source_code() !!}
@endsection

@extends('base')

@section('body_id', 'user_password')

@section('main')
    <h1>{{ t('title.change_password') }}</h1>

    <div class="alert alert-info" role="alert">{{ t('info.change_password') }}</div>

    <form name="change_password" method="post">
        {!! \App\Forms\Bootstrap5::widgetAll($form) !!}

        <button type="submit" class="btn btn-primary">
            {!! icon('tabler:save-changes') !!} {{ t('action.save') }}
        </button>
    </form>
@endsection

@section('sidebar')
    <div class="section">
        <a href="{{ path('user_edit') }}" class="btn btn-lg btn-block btn-danger">
            {!! icon('tabler:pencil') !!} {{ t('action.edit_user') }}
        </a>
    </div>

    @parent


    {!! show_source_code() !!}
@endsection

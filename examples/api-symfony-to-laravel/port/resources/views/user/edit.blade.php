@extends('base')

@section('body_id', 'user_edit')

@section('main')
    <h1>{{ t('title.edit_user') }}</h1>

    <form name="user" method="post">
        {!! \App\Forms\Bootstrap5::widgetAll($form) !!}

        <button type="submit" class="btn btn-primary">
            {!! icon('tabler:save-changes') !!} {{ t('action.save') }}
        </button>
    </form>
@endsection

@section('sidebar')
    <div class="section">
        <a href="{{ path('user_change_password') }}" class="btn btn-lg btn-block btn-danger">
            {!! icon('tabler:key') !!} {{ t('action.change_password') }}
        </a>
    </div>

    @parent


    {!! show_source_code() !!}
@endsection

@extends('base')

@section('body_id', 'homepage')

{{-- the homepage shows neither the header nor the footer --}}
@section('header', '')
@section('footer', '')

@section('body')
    <div class="page-header">
        <h1>{!! t('title.homepage') !!}</h1>

                {!! view('default._language_selector', ['display_current_language' => true])->render() !!}
    </div>

    <div class="row">
        <div class="col-sm">
            <div class="bg-body-tertiary px-3 py-5 rounded-3">
                <p class="fs-4">
                    {!! t('help.browse_app') !!}
                </p>
                <p class="mb-0">
                    <a class="btn btn-primary btn-lg" href="{{ path('blog_index') }}">
                        {!! icon('tabler:users-group', ['font-size' => '21px']) !!} {{ t('action.browse_app') }}
                    </a>
                </p>
            </div>
        </div>

        <div class="col-sm">
            <div class="bg-body-tertiary px-3 py-5 rounded-3">
                <p class="fs-4">
                    {!! t('help.browse_admin') !!}
                </p>
                <p class="mb-0">
                    <a class="btn btn-primary btn-lg" href="{{ path('admin_index') }}">
                        {!! icon('tabler:lock') !!} {{ t('action.browse_admin') }}
                    </a>
                </p>
            </div>
        </div>
    </div>
@endsection

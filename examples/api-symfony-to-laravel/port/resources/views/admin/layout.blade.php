@extends('base')

@section('importmap')
        {!! importmap(['app', 'admin']) !!}
@endsection

@section('header_navigation_links')
    <li class="nav-item">
        <a class="nav-link {{ in_array(\App\Support\Context::get()->route, ['admin_index', 'admin_post_index'], true) ? 'active' : '' }}" href="{{ path('admin_post_index') }}">
            {!! icon('tabler:list') !!} {{ t('menu.post_list') }}
        </a>
    </li>
    <li class="nav-item">
        <a class="nav-link" href="{{ path('blog_index') }}">
            {!! icon('tabler:home') !!} {{ t('menu.back_to_blog') }}
        </a>
    </li>
@endsection

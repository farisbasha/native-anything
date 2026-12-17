{{-- templates/base.html.twig. Twig drops the newline after every tag and comment; the blank-looking runs of spaces below
     reproduce that output byte for byte (the proof compares the HTML as text). --}}
<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ is_rtl() ? 'rtl' : 'ltr' }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="view-transition" content="same-origin">
        <title>@yield('title', 'Symfony Demo application')</title>
        <link rel="alternate" type="application/rss+xml" title="{{ t('rss.title') }}" href="{{ path('blog_rss') }}">
        <link rel="shortcut icon" type="image/svg+xml" href="/favicon.svg">

                                    @section('importmap'){!! importmap('app') !!}@show            </head>

    <body id="@yield('body_id')" class="{{ is_rtl(app()->getLocale()) ? 'rtl' : '' }}">

        @if (array_key_exists('header', $__env->getSections()))@yield('header')@else
            @php($_route = \App\Support\Context::get()->route)
            <header>
                <nav class="navbar navbar-expand-lg fixed-top navbar-dark bg-primary">
                    <div class="container">
                        <a class="navbar-brand" href="{{ path('homepage') }}">
                            Symfony Demo
                        </a>
                        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#appNavbar" aria-controls="appNavbar" aria-expanded="false" aria-label="Toggle navigation">
                            <span class="navbar-toggler-icon"></span>
                        </button>
                        <div class="collapse navbar-collapse" id="appNavbar">
                            <ul class="navbar-nav">
                                @section('header_navigation_links')
                                    <li class="nav-item">
                                        <a class="nav-link {{ $_route === 'blog_index' ? 'active' : '' }}" href="{{ path('blog_index') }}">
                                            {!! icon('tabler:home') !!} {{ t('menu.homepage') }}
                                        </a>
                                    </li>
                                    @if (is_granted('ROLE_ADMIN'))
                                        <li class="nav-item">
                                            <a class="nav-link" href="{{ path('admin_post_index') }}">
                                                {!! icon('tabler:lock') !!} {{ t('menu.admin') }}
                                            </a>
                                        </li>
                                    @endif
                                @show

                                <li class="nav-item">
                                    <a class="nav-link {{ $_route === 'blog_search' ? 'active' : '' }}" href="{{ path('blog_search') }}">
                                        {!! icon('tabler:search') !!} {{ t('menu.search') }}
                                    </a>
                                </li>

                                @if (app_user())
                                    <li class="nav-item dropdown">
                                        <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">
                                            {!! icon('tabler:user') !!} {{ app_user()->full_name }}
                                        </a>
                                        <ul class="dropdown-menu">
                                            <li><a class="dropdown-item" href="{{ path('user_edit') }}">
                                                {!! icon('tabler:id-badge-2') !!} {{ t('menu.user') }}
                                            </a></li>
                                            <li><hr class="dropdown-divider"></li>
                                            <li><a class="dropdown-item" href="{{ path('_logout_main', ['_csrf_token' => csrf_token_for('logout')]) }}">
                                                {!! icon('tabler:logout') !!} {{ t('menu.logout') }}
                                            </a></li>
                                        </ul>
                                    </li>
                                @endif

                                <li class="nav-item">
                                                                        {!! view('default._language_selector', ['display_current_language' => false])->render() !!}
                                </li>
                            </ul>
                        </div>
                    </div>
                </nav>
            </header>
        @endif

        <div class="container body-container">
            @if (array_key_exists('body', $__env->getSections()))@yield('body')@else
                <div class="row">
                    <div id="main" class="col-sm-9">
                        {!! view('default._flash_messages')->render() !!}

                        @yield('main')
                    </div>

                    <div id="sidebar" class="col-sm-3">
                        @section('sidebar')
                            {!! view('blog.about')->render() !!}
                        @show
                    </div>
                </div>
            @endif
        </div>

        @if (array_key_exists('footer', $__env->getSections()))@yield('footer')@else
            <footer>
                <div class="container">
                    <div class="row">
                        <div id="footer-copyright" class="col-md-6">
                            <p>&copy; {{ date('Y') }} - The Symfony Project</p>
                            <p>{{ t('mit_license') }}</p>
                        </div>
                        <div id="footer-resources" class="col-md-6">
                            <p>
                                <a rel="noopener noreferrer" target="_blank" href="https://twitter.com/symfony" title="Symfony on X (formerly Twitter)">
                                    {!! icon('tabler:brand-x', ['font-size' => '28px']) !!} <span class="sr-only">X/Twitter</span>
                                </a>
                                <a target="_blank" href="https://symfony.com/blog/" title="Symfony Blog">
                                    {!! icon('tabler:rss', ['font-size' => '28px']) !!} <span class="sr-only">RSS feed</span>
                                </a>
                            </p>
                        </div>
                    </div>
                </div>
            </footer>
        @endif

                <!-- Page rendered on {{ format_datetime('now', 'long', 'long', '', 'UTC') }} -->
    </body>
</html>

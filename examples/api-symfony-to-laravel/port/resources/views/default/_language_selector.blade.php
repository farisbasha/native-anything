@php($ctx = \App\Support\Context::get())
    <a class="nav-link language-selector-dropdown-button" href="#" role="button" data-bs-toggle="modal" data-bs-target="#locale-selector-modal">
        {!! icon('tabler:world') !!}
        @if ($display_current_language)
            <span class="current-language">{{ \Locale::getDisplayName(app()->getLocale(), app()->getLocale()) }}</span>
        @endif
        <span class="sr-only">{{ t('menu.choose_language') }}</span>
    </a>

    <div id="locale-selector-modal" class="modal" tabindex="-1" aria-hidden="true">
        <div class="modal-lg modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                                        <h1 class="modal-title" lang="en">Choose your language</h1>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="{{ t('action.close') }}"></button>
                </div>

                <div class="modal-body">
                    <ul class="locales">
                        @foreach (locales() as $locale)
@php($is_active = app()->getLocale() === $locale['code'])<li class="{{ $is_active ? 'active' : '' }}{{ is_rtl($locale['code']) ? ' rtl' : '' }}" translate="no">
                                <a class="stretched-link" lang="{{ $locale['code'] }}" hreflang="{{ $locale['code'] }}" href="{{ path($ctx->route ?? 'blog_index', array_merge($ctx->route ? $ctx->routeParams : [], ['_locale' => $locale['code']])) }}">
                                    {{ capitalize($locale['name']) }} <small>{{ $locale['code'] }}</small>
                                </a>
                            </li>
                        @endforeach
                    </ul>
                </div>
            </div>
        </div>
    </div>

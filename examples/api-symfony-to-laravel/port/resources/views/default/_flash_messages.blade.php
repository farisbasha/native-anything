{{-- templates/default/_flash_messages.html.twig: flashes are only looked at when the request came with a session cookie,
     so a visitor without a session never gets one. --}}
@if (\App\Support\Context::get()->hasPreviousSession)
    <div class="messages">
        @foreach (app_flashes() as $type => $messages)
            @foreach ($messages as $message)
                                <div class="alert alert-dismissible alert-{{ $type }} fade show" role="alert">
                    {{ t($message) }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="{{ t('action.close') }}"></button>
                </div>
            @endforeach
        @endforeach
    </div>
@endif

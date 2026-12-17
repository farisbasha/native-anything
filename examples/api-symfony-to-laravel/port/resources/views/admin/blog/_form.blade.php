
@if ($show_confirmation ?? false)
    {!! view('blog._delete_post_confirmation')->render() !!}
@endif

<form name="post" method="post">
    {!! \App\Forms\Bootstrap5::widgetAll($form) !!}

    <button type="submit" class="{{ $button_css ?? 'btn btn-primary' }}">
        {!! icon('tabler:save-changes') !!} {{ $button_label ?? t('label.create_post') }}
    </button>

    @if ($include_back_to_home_link ?? false)
        <a href="{{ path('admin_post_index') }}" class="btn btn-link">
            {!! icon('tabler:list') !!} {{ t('action.back_to_list') }}
        </a>
    @endif
</form>

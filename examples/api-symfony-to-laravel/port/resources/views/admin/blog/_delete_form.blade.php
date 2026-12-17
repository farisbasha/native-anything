{!! view('blog._delete_post_confirmation')->render() !!}
<form action="{{ url_abs('admin_post_delete', ['id' => $post->id]) }}" method="post" data-confirmation="true" id="delete-form">
    <input type="hidden" name="token" value="{{ csrf_token_for('delete') }}" />
    <button type="submit" class="btn btn-block btn-danger">
        {!! icon('tabler:trash') !!}
        {{ t('action.delete_post') }}
    </button>
</form>

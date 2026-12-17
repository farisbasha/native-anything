<div {!! $attributes !!}>
    <div class="form-group">
        <input type="search"
               class="form-control search-field"
               placeholder="{{ t('post.search_for') }}"
               autocomplete="off"
                              data-model="query"
               autofocus
        >
    </div>

    @forelse ($posts as $post)
        {!! view('blog._post', ['post' => $post])->render() !!}
    @empty
        @if ('' !== $query)
            {{ t('post.search_no_results') }}
        @endif
    @endforelse
</div>

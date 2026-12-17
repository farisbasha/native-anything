@extends('admin.layout')

@section('body_id', 'admin_post_index')

@section('main')
    <h1>{{ t('title.post_list') }}</h1>

    <table class="table table-striped table-middle-aligned table-borderless">
        <thead>
            <tr>
                <th scope="col">{{ t('label.title') }}</th>
                <th scope="col">{!! icon('tabler:calendar-month') !!} {{ t('label.published_at') }}</th>
                <th scope="col" class="text-center">{!! icon('tabler:settings') !!} {{ t('label.actions') }}</th>
            </tr>
        </thead>
        <tbody>
        @forelse ($posts as $post)
            <tr>
                <td>{{ $post->title }}</td>
                                <td>{{ format_datetime($post->published_at, 'medium', 'short', '', 'UTC') }}</td>
                <td class="text-right">
                    <div class="item-actions">
                        <a href="{{ path('admin_post_show', ['id' => $post->id]) }}" class="btn btn-sm btn-secondary">
                            {!! icon('tabler:eye') !!} {{ t('action.show') }}
                        </a>

                        <a href="{{ path('admin_post_edit', ['id' => $post->id]) }}" class="btn btn-sm btn-primary">
                            {!! icon('tabler:pencil') !!} {{ t('action.edit') }}
                        </a>
                    </div>
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="4" align="center">{{ t('post.no_posts_found') }}</td>
           </tr>
        @endforelse
        </tbody>
    </table>
@endsection

@section('sidebar')
    <div class="section actions">
        <a href="{{ path('admin_post_new') }}" class="btn btn-lg btn-block btn-success">
            {!! icon('tabler:pencil') !!} {{ t('action.create_post') }}
        </a>
    </div>

    @parent


    {!! show_source_code() !!}
@endsection

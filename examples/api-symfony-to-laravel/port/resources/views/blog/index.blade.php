@extends('base')

@section('body_id', 'blog_index')

@section('main')
    @forelse ($paginator->results as $post)
        {!! view('blog._post', ['post' => $post])->render() !!}
    @empty
        <div class="bg-body-tertiary mb-3 p-3 rounded">{{ t('post.no_posts_found') }}</div>
    @endforelse

    @if ($paginator->hasToPaginate())

        <div class="navigation text-center">
            <ul class="pagination pagination-lg">
                @if ($paginator->hasPreviousPage())
                    <li class="page-item">
                        <a class="page-link" href="{{ path('blog_index_paginated', ['page' => $paginator->previousPage(), 'tag' => $tagName]) }}" rel="previous">
                            {!! icon('tabler:arrow-left') !!} {{ t('paginator.previous') }}
                        </a>
                    </li>
                @else
                    <li class="page-item disabled">
                        <span class="page-link">{!! icon('tabler:arrow-left') !!} {{ t('paginator.previous') }}</span>
                    </li>
                @endif

                @for ($i = 1; $i <= $paginator->lastPage(); $i++)
                    @if ($i === $paginator->currentPage)
                        <li class="page-item active">
                            <span class="page-link">{{ $i }} <span class="sr-only">{{ t('paginator.current') }}</span></span>
                        </li>
                    @else
                        <li class="page-item"><a class="page-link" href="{{ path('blog_index_paginated', ['page' => $i, 'tag' => $tagName]) }}">{{ $i }}</a></li>
                    @endif
                @endfor

                @if ($paginator->hasNextPage())
                    <li class="page-item">
                        <a class="page-link" href="{{ path('blog_index_paginated', ['page' => $paginator->nextPage(), 'tag' => $tagName]) }}">
                            <span>{{ t('paginator.next') }} {!! icon('tabler:arrow-right') !!}</span>
                        </a>
                    </li>
                @else
                    <li class="page-item disabled">
                        <span class="page-link">{{ t('paginator.next') }} {!! icon('tabler:arrow-right') !!}</span>
                    </li>
                @endif
            </ul>
        </div>
    @endif
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
    {!! view('blog._rss')->render() !!}
@endsection

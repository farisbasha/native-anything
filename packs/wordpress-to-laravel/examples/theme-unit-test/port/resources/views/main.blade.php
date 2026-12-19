{{-- What <main> holds for each kind of page: index.php, archive.php, search.php, single.php, page.php, 404.php.
GPL-2.0-or-later, see LICENSE. --}}
@if ($route['kind'] === 'single')
@include('parts.single', ['post' => $route['post'], 'page' => $route['page']])
@elseif ($route['kind'] !== 'list')
@include('parts.not-found')
@else
@php
    $l = $route['listing'];
    $all = \App\Wp\Resolver::listOf($l);
    $pg = \App\Wp\Site::pageOf($all, $route['paged']);
    $home = $l['kind'] === 'home';
    $isSearch = $l['kind'] === 'search';
@endphp
@if (! $pg || count($all) === 0)
@include('parts.nothing-found', ['search' => $isSearch, 'q' => $isSearch ? $l['q'] : ''])
@else
@if ($isSearch)
@include('parts.search-header', ['q' => $l['q'], 'found' => count($all)])
@elseif (! $home)
@include('parts.archive-header', ['listing' => $l])
@endif
@php
    $images = 0;
    $items = $home ? \App\Wp\Resolver::homeItems($pg['items'], $route['paged']) : $pg['items'];
@endphp
@foreach ($items as $p)
@php
    $shows = $p['featured'] && ! $p['protected'] && $p['format'] !== 'aside' && $p['format'] !== 'status';
    $imageIndex = $shows ? $images : 99;
    if ($shows) { $images++; }
@endphp
@include('parts.entry-excerpt', ['post' => $p, 'home' => $home && $route['paged'] === 1, 'imageIndex' => $imageIndex])
@endforeach
@php
    $query = $isSearch && $route['base'] === '/' ? ($l['q'] !== '' ? '?s='.\App\Wp\Head::searchSlug($l['q']) : '?s') : '';
@endphp
{!! \App\Wp\Theme::pagination($route['paged'], $pg['total'], $route['base'], $query) !!}
@endif
@endif

{{-- archive.php's header: the_archive_title() and the_archive_description(). GPL-2.0-or-later, see LICENSE. --}}
@php $description = $listing['kind'] === 'term' ? $listing['term']['description'] : ''; @endphp
<header class="page-header alignwide">
<h1 class="page-title">
@if ($listing['kind'] === 'term' && $listing['term']['taxonomy'] === 'post_format')
{{ \App\Wp\Theme::FORMAT_NAMES[str_replace('post-format-', '', $listing['term']['slug'])] ?? $listing['term']['name'] }}
@elseif ($listing['kind'] === 'term')
{{ $listing['term']['taxonomy'] === 'category' ? 'Category: ' : 'Tag: ' }}<span>{{ $listing['term']['name'] }}</span>
@elseif ($listing['kind'] === 'author')
Author: <span>{{ $listing['author']['displayName'] }}</span>
@elseif ($listing['d'] ?? null)
Day: <span>{{ \App\Wp\Dates::date($listing['y'].'-'.$listing['m'].'-'.$listing['d']) }}</span>
@elseif ($listing['m'] ?? null)
Month: <span>{{ \App\Wp\Dates::month($listing['y'], $listing['m']) }}</span>
@else
Year: <span>{{ $listing['y'] }}</span>
@endif
</h1>
@if ($description)
<div class="archive-description">{!! '<p>'.$description."</p>\n" !!}</div>
@endif
</header>

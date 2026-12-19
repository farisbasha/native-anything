{{-- The theme's post taxonomies (twenty_twenty_one_entry_meta_footer): categories and tags by name. GPL-2.0-or-later, see
LICENSE. --}}
@php
    $cats = \App\Wp\Theme::byName(array_values(array_filter(array_map(fn ($id) => \App\Wp\Site::term($id), $post['categories']))));
    $tags = \App\Wp\Theme::byName(array_values(array_filter(array_map(fn ($id) => \App\Wp\Site::term($id), $post['tags']))));
    $link = fn ($t, $rel) => '<a href="'.e(\App\Wp\Content::url($t['path'])).'" rel="'.$rel.'">'.e($t['name']).'</a>';
@endphp
@if ($cats || $tags)
<div class="post-taxonomies">
@if ($cats)
<span class="cat-links">Categorized as {!! implode(', ', array_map(fn ($t) => $link($t, 'category tag'), $cats)) !!} </span>
@endif
@if ($tags)
<span class="tags-links">Tagged {!! implode(', ', array_map(fn ($t) => $link($t, 'tag'), $tags)) !!}</span>
@endif
</div>
@endif

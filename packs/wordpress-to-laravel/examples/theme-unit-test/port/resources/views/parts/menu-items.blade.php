{{-- Walker_Nav_Menu with the theme's submenu toggle (twenty_twenty_one_add_sub_menu_toggle). GPL-2.0-or-later, see LICENSE. --}}
@foreach ($items as $it)
@continue($it['parent'] !== $parent)
@php
    $kids = array_values(array_filter($items, fn ($k) => $k['parent'] === $it['id']));
    $cls = array_values(array_unique($classes[$it['id']] ?? []));
    if ($kids) { $cls[] = 'menu-item-has-children'; }
    $cls[] = 'menu-item-'.$it['id'];
    $isCurrent = in_array('current-menu-item', $cls, true);
@endphp
<li id="menu-item-{{ $it['id'] }}" class="{{ implode(' ', $cls) }}">
<a {!! \App\Wp\Theme::attrs(['href' => $it['url'], 'title' => $it['attrTitle'] ?: null, 'target' => $it['target'] ?: null, 'rel' => $it['xfn'] ?: null, 'aria-current' => $isCurrent ? 'page' : null]) !!}>{{ $it['title'] }}</a>
@if ($kids && $depth === 0)
<button class="sub-menu-toggle" aria-expanded="false" onclick="twentytwentyoneExpandSubMenu(this)">
<span class="icon-plus">{!! \App\Wp\Theme::icon('plus', 18) !!}</span>
<span class="icon-minus">{!! \App\Wp\Theme::icon('minus', 18) !!}</span>
<span class="screen-reader-text">Open menu</span>
</button>
@endif
@if ($kids)
<ul class="sub-menu">
@include('parts.menu-items', ['items' => $items, 'classes' => $classes, 'parent' => $it['id'], 'depth' => $depth + 1])
</ul>
@endif
</li>
@endforeach

{{-- searchform.php of the theme. GPL-2.0-or-later, see LICENSE. --}}
<form role="search" method="get" class="search-form" action="{{ \App\Wp\Content::url('/') }}">
<label for="{{ $id }}">Search…</label>
<input type="search" id="{{ $id }}" class="search-field" value="{{ $value }}" name="s">
<input type="submit" class="search-submit" value="Search">
</form>

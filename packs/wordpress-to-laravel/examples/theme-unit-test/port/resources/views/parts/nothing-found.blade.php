{{-- template-parts/content/content-none.php. GPL-2.0-or-later, see LICENSE. --}}
<section class="no-results not-found">
<header class="page-header alignwide">
@if ($search)
<h1 class="page-title">Results for &quot;<span class="page-description search-term">{{ $q }}</span>&quot;</h1>
@else
<h1 class="page-title">Nothing here</h1>
@endif
</header>
<div class="page-content default-max-width">
@if ($search)
<p>Sorry, but nothing matched your search terms. Please try again with some different keywords.</p>
@else
<p>It seems we can’t find what you’re looking for. Perhaps searching can help.</p>
@endif
@include('parts.search-form', ['id' => 'search-form-1', 'value' => $q])
</div>
</section>

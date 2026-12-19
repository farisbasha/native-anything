{{-- search.php's header and result count. GPL-2.0-or-later, see LICENSE. --}}
<header class="page-header alignwide">
<h1 class="page-title">Results for &quot;<span class="page-description search-term">{{ $q }}</span>&quot;</h1>
</header>
<div class="search-result-count default-max-width">{{ 'We found '.$found.' '.($found === 1 ? 'result' : 'results').' for your search.' }}</div>

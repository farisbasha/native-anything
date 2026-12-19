<?php

// Every address goes to one controller: WordPress's address grammar (dated permalinks, pages by path, archives, feeds, the
// trailing slash, ?p= and the other query forms) is decided on the raw request target by App\Wp\Resolver, because Laravel's
// router drops the trailing slash and decodes the path before matching (rule routes.01). GPL-2.0-or-later, see LICENSE.

use App\Http\Controllers\SiteController;
use Illuminate\Support\Facades\Route;

Route::get('/{any?}', SiteController::class)->where('any', '.*');

<?php

use App\Http\Controllers\Clients;
use App\Http\Controllers\ClientsAjax;
use App\Http\Controllers\Dashboard;
use App\Http\Controllers\Guest;
use App\Http\Controllers\Invoices;
use App\Http\Controllers\Payments;
use App\Http\Controllers\Quotes;
use App\Http\Controllers\Sessions;
use App\Http\Controllers\Welcome;
use Illuminate\Support\Facades\Route;

/*
 * CodeIgniter routes by segments: /index.php/<module>/<method>/<arguments> (the module's controller has the module's
 * name; clients/ajax/<method> is the module's Ajax controller). Every HTTP method reaches the same controller method.
 * The default controller is dashboard. Anything else is CodeIgniter's 404 page (bootstrap/app.php).
 */
Route::any('/', [Dashboard::class, 'index']);
Route::any('dashboard', [Dashboard::class, 'index']);
Route::any('dashboard/index', [Dashboard::class, 'index']);

Route::any('welcome', [Welcome::class, 'index']);
Route::any('welcome/index', [Welcome::class, 'index']);

Route::any('guest', [Guest::class, 'index']);
Route::any('guest/index', [Guest::class, 'index']);

Route::any('sessions', [Sessions::class, 'index']);
Route::any('sessions/index', [Sessions::class, 'index']);
Route::any('sessions/login', [Sessions::class, 'login']);
Route::any('sessions/logout', [Sessions::class, 'logout']);
Route::any('sessions/passwordreset/{token?}', [Sessions::class, 'passwordreset']);

Route::any('clients', [Clients::class, 'index']);
Route::any('clients/index', [Clients::class, 'index']);
Route::any('clients/status/{status?}/{page?}', [Clients::class, 'status']);
Route::any('clients/form/{id?}', [Clients::class, 'form']);
Route::any('clients/view/{client_id}/{activeTab?}/{page?}', [Clients::class, 'view']);
Route::any('clients/delete/{client_id}', [Clients::class, 'delete']);
Route::any('clients/ajax/{method}', [ClientsAjax::class, 'dispatch'])
    ->whereIn('method', ['name_query', 'get_latest', 'save_client_note', 'load_client_notes', 'delete_client_note']);

Route::any('invoices', [Invoices::class, 'index']);
Route::any('invoices/index', [Invoices::class, 'index']);
Route::any('invoices/status/{status?}/{page?}', [Invoices::class, 'status']);
Route::any('invoices/view/{invoice_id}', [Invoices::class, 'view']);

Route::any('quotes', [Quotes::class, 'index']);
Route::any('quotes/index', [Quotes::class, 'index']);
Route::any('quotes/status/{status?}/{page?}', [Quotes::class, 'status']);
Route::any('quotes/view/{quote_id}', [Quotes::class, 'view']);

Route::any('payments', [Payments::class, 'index']);
Route::any('payments/index/{page?}', [Payments::class, 'index']);
Route::any('payments/form/{id?}', [Payments::class, 'form']);
Route::any('payments/delete/{id}', [Payments::class, 'delete']);

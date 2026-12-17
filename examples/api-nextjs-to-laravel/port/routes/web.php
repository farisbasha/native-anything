<?php

use App\Http\Controllers\Actions\AccountActions;
use App\Http\Controllers\Actions\AuthActions;
use App\Http\Controllers\Actions\TeamActions;
use App\Http\Controllers\ApiController;
use App\Http\Controllers\PageController;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\NextMiddleware;
use App\Http\Middleware\SameOrigin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Route handlers (app/api): outside the page middleware, as the original's matcher excludes /api.
Route::get('/api/user', [ApiController::class, 'user']);
Route::get('/api/team', [ApiController::class, 'team']);
Route::get('/api/stripe/checkout', [ApiController::class, 'checkout']);
Route::post('/api/stripe/webhook', [ApiController::class, 'webhook']);

// Server actions: a POST to the page's own path, the action named by `X-Action` (the counterpart of `Next-Action`).
$actions = [
    'signIn' => [AuthActions::class, 'signIn'],
    'signUp' => [AuthActions::class, 'signUp'],
    'signOut' => [AuthActions::class, 'signOut'],
    'updateAccount' => [AccountActions::class, 'updateAccount'],
    'updatePassword' => [AccountActions::class, 'updatePassword'],
    'deleteAccount' => [AccountActions::class, 'deleteAccount'],
    'inviteTeamMember' => [TeamActions::class, 'inviteTeamMember'],
    'removeTeamMember' => [TeamActions::class, 'removeTeamMember'],
    'checkoutAction' => [TeamActions::class, 'checkout'],
    'customerPortalAction' => [TeamActions::class, 'customerPortal'],
];

Route::middleware([NextMiddleware::class, SameOrigin::class, HandleInertiaRequests::class])->group(function () use ($actions) {
    Route::get('/', [PageController::class, 'home']);
    Route::get('/pricing', [PageController::class, 'pricing']);
    Route::get('/sign-in', [PageController::class, 'signIn']);
    Route::get('/sign-up', [PageController::class, 'signUp']);
    Route::get('/dashboard', [PageController::class, 'team']);
    Route::get('/dashboard/general', [PageController::class, 'general']);
    Route::get('/dashboard/activity', [PageController::class, 'activity']);
    Route::get('/dashboard/security', [PageController::class, 'security']);

    Route::post('/{path?}', function (Request $request) use ($actions) {
        $name = (string) $request->header('x-action');
        if (! isset($actions[$name])) {
            // Next.js: an unknown action id
            return response('Server action not found.', 404, ['Content-Type' => 'text/plain', 'x-nextjs-action-not-found' => '1']);
        }
        [$class, $method] = $actions[$name];

        return app($class)->{$method}($request);
    })->where('path', '.*');

    Route::fallback([PageController::class, 'notFound']);
});

<?php

namespace App\Http\Controllers;

use App\Support\Json;
use App\Support\Session;
use App\Support\Stripe;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/** One method per page folder of the original's app/ (route groups add no path segment). */
class PageController
{
    public function home()
    {
        return Inertia::render('home');
    }

    public function pricing()
    {
        return Inertia::render('pricing', ['prices' => Stripe::prices(), 'products' => Stripe::products()]);
    }

    public function signIn()
    {
        return Inertia::render('sign-in');
    }

    public function signUp()
    {
        return Inertia::render('sign-up');
    }

    public function team()
    {
        return Inertia::render('dashboard/team');
    }

    public function general()
    {
        return Inertia::render('dashboard/general');
    }

    public function security()
    {
        return Inertia::render('dashboard/security');
    }

    public function activity(Request $request)
    {
        $user = Session::user($request) ?? abort(500); // getActivityLogs throws without a user

        return Inertia::render('dashboard/activity', [
            'logs' => Json::activity($user),
            'serverNow' => gmdate('Y-m-d\TH:i:s\Z'),
        ]);
    }

    public function notFound(Request $request): Response
    {
        return Inertia::render('not-found')->toResponse($request)->setStatusCode(404);
    }
}

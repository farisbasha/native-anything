<?php

namespace App\Http\Middleware;

use App\Support\InvalidSession;
use App\Support\Json;
use App\Support\Session;
use Illuminate\Http\Request;
use Inertia\Middleware;

/** Shares what the original's root layout puts in the SWR fallback: getUser() and getTeamForUser() for this request. */
class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        try {
            $user = Session::user($request);
        } catch (InvalidSession) {
            $user = null;
        }

        return array_merge(parent::share($request), [
            'user' => Json::user($user),
            'team' => Json::teamFor($user),
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Support\Json;
use App\Support\Session;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Support\Untyped;
use Symfony\Component\HttpFoundation\Response;

/** The route handlers of app/api. Outside the session middleware and the cookie refresh, as the original's matcher excludes /api. */
class ApiController
{
    private function json(mixed $v): JsonResponse
    {
        return \App\Support\Action::plainJson($v);
    }

    public function user(Request $request): JsonResponse
    {
        return $this->json(Json::user(Session::user($request)));
    }

    public function team(Request $request): JsonResponse
    {
        return $this->json(Json::teamFor(Session::user($request)));
    }

    /**
     * Back from Stripe Checkout. Without `session_id`: to /pricing. Every failure (an unknown session included) is caught by
     * the original and sent to /error, a page that does not exist.
     */
    public function checkout(Request $request): Response
    {
        // a route handler's `new URL('/pricing', request.url)` names the server's own address (`http://localhost:3000`), not the
        // request's host, and it is sent as it is (absolute): APP_URL holds that address
        $origin = rtrim((string) config('app.url'), '/');
        $sessionId = $request->query('session_id');
        if (! $sessionId) {
            return Untyped::handlerRedirect($origin.'/pricing');
        }
        try {
            $userId = \App\Support\StripeCheckout::complete((string) $sessionId);
        } catch (\Throwable) {
            return Untyped::handlerRedirect($origin.'/error');
        }

        return Session::setFor(Untyped::handlerRedirect($origin.'/dashboard'), $userId);
    }

    /** Stripe events. Only the signature failure is reachable without Stripe's signing secret. */
    public function webhook(Request $request): Response
    {
        if (! \App\Support\StripeCheckout::verifySignature($request->getContent(), (string) $request->header('stripe-signature'))) {
            return \App\Support\Action::plainJson(['error' => 'Webhook signature verification failed.'], 400);
        }

        return \App\Support\Action::plainJson(['received' => true]);
    }
}

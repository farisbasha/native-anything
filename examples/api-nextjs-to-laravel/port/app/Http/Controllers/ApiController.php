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
        return new JsonResponse($v, 200, [], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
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
            return new JsonResponse(['error' => 'Webhook signature verification failed.'], 400);
        }

        return new JsonResponse(['received' => true]);
    }
}

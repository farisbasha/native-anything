<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** The data side of app/api/stripe/checkout and app/api/stripe/webhook. */
final class StripeCheckout
{
    private static function get(string $path, array $query = []): array
    {
        $ca = env('STRIPE_CA_BUNDLE');

        return Http::baseUrl('https://api.stripe.com/v1')->withToken((string) env('STRIPE_SECRET_KEY'))
            ->withOptions(['verify' => $ca ?: true])->throw()->get($path, $query)->json();
    }

    /** Records the subscription of a finished checkout on the user's team; returns the user id. Throws on anything missing. */
    public static function complete(string $sessionId): int
    {
        $session = self::get('/checkout/sessions/'.$sessionId, ['expand' => ['customer', 'subscription']]);
        if (! is_array($session['customer'] ?? null)) {
            throw new \RuntimeException('Invalid customer data from Stripe.');
        }
        $sub = $session['subscription'] ?? null;
        $subId = is_array($sub) ? ($sub['id'] ?? null) : $sub;
        if (! $subId) {
            throw new \RuntimeException('No subscription found for this session.');
        }
        $subscription = self::get('/subscriptions/'.$subId, ['expand' => ['items.data.price.product']]);
        $plan = $subscription['items']['data'][0]['price'] ?? null;
        $productId = $plan['product']['id'] ?? null;
        if (! $plan || ! $productId) {
            throw new \RuntimeException('No plan found for this subscription.');
        }
        $userId = $session['client_reference_id'] ?? null;
        $user = $userId === null ? null : DB::table('users')->where('id', (int) $userId)->first();
        if (! $user) {
            throw new \RuntimeException('User not found in database.');
        }
        $teamId = DB::table('team_members')->where('user_id', $user->id)->value('team_id');
        if ($teamId === null) {
            throw new \RuntimeException('User is not associated with any team.');
        }
        DB::table('teams')->where('id', $teamId)->update([
            'stripe_customer_id' => $session['customer']['id'],
            'stripe_subscription_id' => $subId,
            'stripe_product_id' => $productId,
            'plan_name' => $plan['product']['name'] ?? null,
            'subscription_status' => $subscription['status'] ?? null,
            'updated_at' => DB::raw('now()'),
        ]);

        return (int) $user->id;
    }

    /** Stripe's scheme: `t=<unix>,v1=<hmac-sha256 of "t.payload">`, five minutes of tolerance. */
    public static function verifySignature(string $payload, string $header): bool
    {
        $secret = (string) env('STRIPE_WEBHOOK_SECRET');
        if ($header === '' || $secret === '') {
            return false;
        }
        $t = null;
        $sigs = [];
        foreach (explode(',', $header) as $part) {
            [$k, $v] = array_pad(explode('=', $part, 2), 2, '');
            if ($k === 't') {
                $t = $v;
            } elseif ($k === 'v1') {
                $sigs[] = $v;
            }
        }
        if ($t === null || ! $sigs || abs(time() - (int) $t) > 300) {
            return false;
        }
        $expected = hash_hmac('sha256', $t.'.'.$payload, $secret);
        foreach ($sigs as $s) {
            if (hash_equals($expected, $s)) {
                return true;
            }
        }

        return false;
    }
}

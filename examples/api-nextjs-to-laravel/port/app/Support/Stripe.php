<?php

namespace App\Support;

use App\Models\Team;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Response;

/**
 * The calls lib/payments/stripe.ts makes, over Stripe's REST API with the same key (STRIPE_SECRET_KEY). Stripe's Node library
 * sends form-encoded bodies with bracketed keys; Laravel's HTTP client does the same with asForm(). STRIPE_CA_BUNDLE (optional)
 * is the CA file of a test double that answers for api.stripe.com, the counterpart of the original's NODE_EXTRA_CA_CERTS.
 */
final class Stripe
{
    private static function http()
    {
        $ca = env('STRIPE_CA_BUNDLE');

        return Http::baseUrl('https://api.stripe.com/v1')
            ->withToken((string) env('STRIPE_SECRET_KEY'))
            ->withHeaders(['Stripe-Version' => '2025-04-30.basil'])
            ->withOptions(['verify' => $ca ?: true])
            ->asForm()
            ->throw();
    }

    /** getStripePrices() */
    public static function prices(): array
    {
        $data = self::http()->get('/prices', ['expand' => ['data.product'], 'active' => 'true', 'type' => 'recurring'])->json('data') ?? [];

        return array_map(fn ($p) => [
            'id' => $p['id'],
            'productId' => is_string($p['product']) ? $p['product'] : $p['product']['id'],
            'unitAmount' => $p['unit_amount'] ?? null,
            'currency' => $p['currency'] ?? null,
            'interval' => $p['recurring']['interval'] ?? null,
            'trialPeriodDays' => $p['recurring']['trial_period_days'] ?? null,
        ], $data);
    }

    /** getStripeProducts() */
    public static function products(): array
    {
        $data = self::http()->get('/products', ['active' => 'true', 'expand' => ['data.default_price']])->json('data') ?? [];

        return array_map(fn ($p) => [
            'id' => $p['id'],
            'name' => $p['name'],
            'description' => $p['description'] ?? null,
            'defaultPriceId' => is_array($p['default_price'] ?? null) ? $p['default_price']['id'] : ($p['default_price'] ?? null),
        ], $data);
    }

    /** createCheckoutSession(): signed out or teamless goes to sign-up, otherwise to the URL Stripe returns. */
    public static function checkoutRedirect(?Team $team, ?int $userId, string $priceId): Response
    {
        if (! $team || ! $userId) {
            return Action::redirect('/sign-up?redirect=checkout&priceId='.$priceId);
        }
        $base = rtrim((string) env('BASE_URL'), '/');
        $body = [
            'payment_method_types' => ['card'],
            'line_items' => [['price' => $priceId, 'quantity' => 1]],
            'mode' => 'subscription',
            'success_url' => $base.'/api/stripe/checkout?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url' => $base.'/pricing',
            'client_reference_id' => (string) $userId,
            'allow_promotion_codes' => 'true',
            'subscription_data' => ['trial_period_days' => 14],
        ];
        if ($team->stripe_customer_id) {
            $body['customer'] = $team->stripe_customer_id;
        }

        return Action::redirect((string) self::http()->post('/checkout/sessions', $body)->json('url'));
    }

    /** createCustomerPortalSession(): the first portal configuration, or a new one for the team's product. */
    public static function portalUrl(Team $team): string
    {
        $configs = self::http()->get('/billing_portal/configurations')->json('data') ?? [];
        $configId = $configs[0]['id'] ?? null;
        if (! $configId) {
            $product = self::http()->get('/products/'.$team->stripe_product_id)->json();
            if (! ($product['active'] ?? false)) {
                abort(500);
            }
            $prices = self::http()->get('/prices', ['product' => $product['id'], 'active' => 'true'])->json('data') ?? [];
            if (! $prices) {
                abort(500);
            }
            $configId = self::http()->post('/billing_portal/configurations', [
                'business_profile' => ['headline' => 'Manage your subscription'],
                'features' => [
                    'subscription_update' => [
                        'enabled' => 'true',
                        'default_allowed_updates' => ['price', 'quantity', 'promotion_code'],
                        'proration_behavior' => 'create_prorations',
                        'products' => [['product' => $product['id'], 'prices' => array_column($prices, 'id')]],
                    ],
                    'subscription_cancel' => [
                        'enabled' => 'true', 'mode' => 'at_period_end',
                        'cancellation_reason' => ['enabled' => 'true', 'options' => ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other']],
                    ],
                    'payment_method_update' => ['enabled' => 'true'],
                ],
            ])->json('id');
        }

        return (string) self::http()->post('/billing_portal/sessions', [
            'customer' => $team->stripe_customer_id,
            'return_url' => rtrim((string) env('BASE_URL'), '/').'/dashboard',
            'configuration' => $configId,
        ])->json('url');
    }
}

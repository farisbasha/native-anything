<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;

/** modules/quotes/models/Mdl_quotes.php (the read side) */
final class Quotes extends CiModel
{
    protected string $table = 'ip_quotes';

    protected string $primaryKey = 'ip_quotes.quote_id';

    public static function statuses(): array
    {
        return [
            '1' => ['label' => trans('draft'), 'class' => 'draft', 'href' => 'quotes/status/draft'],
            '2' => ['label' => trans('sent'), 'class' => 'sent', 'href' => 'quotes/status/sent'],
            '3' => ['label' => trans('viewed'), 'class' => 'viewed', 'href' => 'quotes/status/viewed'],
            '4' => ['label' => trans('approved'), 'class' => 'approved', 'href' => 'quotes/status/approved'],
            '5' => ['label' => trans('rejected'), 'class' => 'rejected', 'href' => 'quotes/status/rejected'],
            '6' => ['label' => trans('canceled'), 'class' => 'canceled', 'href' => 'quotes/status/canceled'],
        ];
    }

    protected function defaults(Builder $q): void
    {
        $q->selectRaw("SQL_CALC_FOUND_ROWS ip_users.user_id, ip_users.user_type, ip_users.user_date_created,
            ip_users.user_date_modified, ip_users.user_name, ip_users.user_company, ip_users.user_address_1, ip_users.user_address_2,
            ip_users.user_city, ip_users.user_state, ip_users.user_zip, ip_users.user_country, ip_users.user_phone, ip_users.user_fax,
            ip_users.user_mobile, ip_users.user_email, ip_users.user_web, ip_users.user_vat_id, ip_users.user_tax_code,
            ip_users.user_active, ip_users.user_language, ip_users.user_subscribernumber, ip_users.user_iban, ip_users.user_gln,
            ip_users.user_rcc, ip_users.user_bank, ip_users.user_bic, ip_users.user_remittance_text, ip_users.user_invoicing_contact,
            ip_clients.*, ip_quote_amounts.quote_amount_id,
            IFnull(ip_quote_amounts.quote_item_subtotal, '0.00') AS quote_item_subtotal,
            IFnull(ip_quote_amounts.quote_item_tax_total, '0.00') AS quote_item_tax_total,
            IFnull(ip_quote_amounts.quote_tax_total, '0.00') AS quote_tax_total,
            IFnull(ip_quote_amounts.quote_total, '0.00') AS quote_total,
            ip_invoices.invoice_number,
            ip_quotes.*");
        $q->join('ip_clients', 'ip_clients.client_id', '=', 'ip_quotes.client_id');
        $q->join('ip_users', 'ip_users.user_id', '=', 'ip_quotes.user_id');
        $q->leftJoin('ip_quote_amounts', 'ip_quote_amounts.quote_id', '=', 'ip_quotes.quote_id');
        $q->leftJoin('ip_invoices', 'ip_invoices.invoice_id', '=', 'ip_quotes.invoice_id');
        $q->orderByRaw('ip_quotes.quote_date_created DESC, ip_quotes.quote_number DESC, ip_quotes.quote_id DESC');
    }

    public function limit(int $n): static
    {
        return $this->direct(fn (Builder $q) => $q->limit($n));
    }

    public function status(int $status): static
    {
        return $this->filter(fn (Builder $q) => $q->where('quote_status_id', $status));
    }

    public function is_open(): static
    {
        return $this->filter(fn (Builder $q) => $q->whereIn('quote_status_id', [2, 3]));
    }

    public function by_client($client_id): static
    {
        return $this->filter(fn (Builder $q) => $q->where('ip_quotes.client_id', $client_id));
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;

/** modules/invoices/models/Mdl_invoices.php (the read side: lists, filters, one invoice) */
final class Invoices extends CiModel
{
    protected string $table = 'ip_invoices';

    protected string $primaryKey = 'ip_invoices.invoice_id';

    public static function statuses(): array
    {
        return [
            '1' => ['label' => trans('draft'), 'class' => 'draft', 'href' => 'invoices/status/draft'],
            '2' => ['label' => trans('sent'), 'class' => 'sent', 'href' => 'invoices/status/sent'],
            '3' => ['label' => trans('viewed'), 'class' => 'viewed', 'href' => 'invoices/status/viewed'],
            '4' => ['label' => trans('paid'), 'class' => 'paid', 'href' => 'invoices/status/paid'],
        ];
    }

    protected function defaults(Builder $q): void
    {
        $q->selectRaw("SQL_CALC_FOUND_ROWS ip_quotes.*, ip_users.user_id, ip_users.user_type, ip_users.user_date_created,
            ip_users.user_date_modified, ip_users.user_name, ip_users.user_company, ip_users.user_address_1, ip_users.user_address_2,
            ip_users.user_city, ip_users.user_state, ip_users.user_zip, ip_users.user_country, ip_users.user_phone, ip_users.user_fax,
            ip_users.user_mobile, ip_users.user_email, ip_users.user_web, ip_users.user_vat_id, ip_users.user_tax_code,
            ip_users.user_active, ip_users.user_language, ip_users.user_subscribernumber, ip_users.user_iban, ip_users.user_gln,
            ip_users.user_rcc, ip_users.user_bank, ip_users.user_bic, ip_users.user_remittance_text, ip_users.user_invoicing_contact,
            ip_clients.*, ip_invoice_sumex.*, ip_invoice_amounts.invoice_amount_id,
            IFnull(ip_invoice_amounts.invoice_item_subtotal, '0.00') AS invoice_item_subtotal,
            IFnull(ip_invoice_amounts.invoice_item_tax_total, '0.00') AS invoice_item_tax_total,
            IFnull(ip_invoice_amounts.invoice_tax_total, '0.00') AS invoice_tax_total,
            IFnull(ip_invoice_amounts.invoice_total, '0.00') AS invoice_total,
            IFnull(ip_invoice_amounts.invoice_paid, '0.00') AS invoice_paid,
            IFnull(ip_invoice_amounts.invoice_balance, '0.00') AS invoice_balance,
            ip_invoice_amounts.invoice_sign AS invoice_sign,
            (CASE WHEN ip_invoices.invoice_status_id NOT IN (1,4) AND DATEDIFF(NOW(), invoice_date_due) > 0 THEN 1 ELSE 0 END) is_overdue,
            DATEDIFF(NOW(), invoice_date_due) AS days_overdue,
            (CASE (SELECT COUNT(*) FROM ip_invoices_recurring WHERE ip_invoices_recurring.invoice_id = ip_invoices.invoice_id and ip_invoices_recurring.recur_next_date IS NOT NULL) WHEN 0 THEN 0 ELSE 1 END) AS invoice_is_recurring,
            ip_invoices.*");
        $q->join('ip_clients', 'ip_clients.client_id', '=', 'ip_invoices.client_id');
        $q->join('ip_users', 'ip_users.user_id', '=', 'ip_invoices.user_id');
        $q->leftJoin('ip_invoice_amounts', 'ip_invoice_amounts.invoice_id', '=', 'ip_invoices.invoice_id');
        $q->leftJoin('ip_invoice_sumex', 'sumex_invoice', '=', 'ip_invoices.invoice_id');
        $q->leftJoin('ip_quotes', 'ip_quotes.invoice_id', '=', 'ip_invoices.invoice_id');
        $q->orderByRaw('ip_invoices.invoice_date_created DESC, ip_invoices.invoice_number DESC, ip_invoices.invoice_id DESC');
    }

    public function limit(int $n): static
    {
        return $this->direct(fn (Builder $q) => $q->limit($n));
    }

    public function is_open(): static
    {
        return $this->filter(fn (Builder $q) => $q->whereIn('invoice_status_id', [2, 3])->whereRaw('invoice_balance <> "0.00"'));
    }

    public function is_draft(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('invoice_status_id', 1));
    }

    public function is_sent(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('invoice_status_id', 2));
    }

    public function is_viewed(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('invoice_status_id', 3));
    }

    public function is_paid(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('invoice_status_id', 4)->orWhere('invoice_balance', '0.00'));
    }

    public function is_overdue(): static
    {
        return $this->filter(fn (Builder $q) => $q->having('is_overdue', '=', 1));
    }

    public function by_client($client_id): static
    {
        return $this->filter(fn (Builder $q) => $q->where('ip_invoices.client_id', $client_id));
    }

    public function get_parent_invoice_number($parent_invoice_id)
    {
        return self::make()->get_by_id($parent_invoice_id)->invoice_number;
    }

    /** Password_Encryption_Trait::decrypt_password() */
    public static function decrypt_password($password): string
    {
        return decrypt_password($password);
    }
}

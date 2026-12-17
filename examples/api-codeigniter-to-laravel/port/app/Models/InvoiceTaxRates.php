<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;

/** modules/invoices/models/Mdl_invoice_tax_rates.php */
final class InvoiceTaxRates extends CiModel
{
    protected string $table = 'ip_invoice_tax_rates';

    protected string $primaryKey = 'ip_invoice_tax_rates.invoice_tax_rate_id';

    protected function defaults(Builder $q): void
    {
        $q->selectRaw('`ip_tax_rates`.`tax_rate_name` AS `invoice_tax_rate_name`, `ip_tax_rates`.`tax_rate_percent` AS `invoice_tax_rate_percent`, `ip_invoice_tax_rates`.*');
        $q->join('ip_tax_rates', 'ip_tax_rates.tax_rate_id', '=', 'ip_invoice_tax_rates.tax_rate_id');
    }
}

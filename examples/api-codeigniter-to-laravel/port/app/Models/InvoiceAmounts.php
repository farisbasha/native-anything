<?php

namespace App\Models;

use Illuminate\Support\Facades\DB;

/** modules/invoices/models/Mdl_invoice_amounts.php: the dashboard's totals per status for a period */
final class InvoiceAmounts
{
    private const STATUS_TOTALS = [
            'this-month' => 'SELECT ip_invoices.invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(ip_invoice_amounts.invoice_paid) ELSE SUM(ip_invoice_amounts.invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND MONTH(ip_invoices.invoice_date_created) = MONTH(NOW()) AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW()) GROUP BY ip_invoices.invoice_status_id',
            'last-month' => 'SELECT invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(invoice_paid) ELSE SUM(invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND MONTH(ip_invoices.invoice_date_created) = MONTH(NOW() - INTERVAL 1 MONTH) AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW()) GROUP BY ip_invoices.invoice_status_id',
            'this-quarter' => 'SELECT invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(ip_invoice_amounts.invoice_paid) ELSE SUM(ip_invoice_amounts.invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND QUARTER(ip_invoices.invoice_date_created) = QUARTER(NOW()) AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW()) GROUP BY ip_invoices.invoice_status_id',
            'last-quarter' => 'SELECT invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(invoice_paid) ELSE SUM(invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND QUARTER(ip_invoices.invoice_date_created) = QUARTER(NOW() - INTERVAL 1 QUARTER) AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW()) GROUP BY ip_invoices.invoice_status_id',
            'this-year' => 'SELECT invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(ip_invoice_amounts.invoice_paid) ELSE SUM(ip_invoice_amounts.invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW()) GROUP BY ip_invoices.invoice_status_id',
            'last-year' => 'SELECT invoice_status_id, (CASE ip_invoices.invoice_status_id WHEN 4 THEN SUM(invoice_paid) ELSE SUM(invoice_balance) END) AS sum_total, COUNT(*) AS num_total FROM ip_invoice_amounts JOIN ip_invoices ON ip_invoices.invoice_id = ip_invoice_amounts.invoice_id AND YEAR(ip_invoices.invoice_date_created) = YEAR(NOW() - INTERVAL 1 YEAR) GROUP BY ip_invoices.invoice_status_id',
    ];

    public static function get_status_totals($period = ''): array
    {
        $sql = self::STATUS_TOTALS[$period] ?? self::STATUS_TOTALS['this-month'];
        $results = array_map(fn ($row) => (array) $row, DB::select($sql));
        $return = [];
        foreach (Invoices::statuses() as $key => $status) {
            $return[$key] = [
                'invoice_status_id' => $key,
                'class' => $status['class'],
                'label' => $status['label'],
                'href' => $status['href'],
                'sum_total' => 0,
                'num_total' => 0,
            ];
        }
        foreach ($results as $result) {
            $return[$result['invoice_status_id']] = array_merge($return[$result['invoice_status_id']], $result);
        }

        return $return;
    }

    /** get_global_discount() */
    public static function get_global_discount($invoice_id)
    {
        return DB::selectOne('SELECT SUM(item_subtotal) - (SUM(item_total) - SUM(item_tax_total) + SUM(item_discount)) AS global_discount
            FROM ip_invoice_item_amounts WHERE item_id IN (SELECT item_id FROM ip_invoice_items WHERE invoice_id = ?)', [$invoice_id])->global_discount;
    }

    /**
     * calculate() in the mode the original runs (LEGACY_CALCULATION=true): the item totals, less the item discounts, plus
     * the item taxes, less the invoice discount; the payments; the invoice taxes; then a fully paid invoice becomes paid
     * (status 4, the first payment's method) and read-only when its status is the read_only_toggle setting.
     */
    public static function calculate($invoice_id, array $global_discount): void
    {
        $decimals = (int) get_setting('tax_rate_decimal_places');
        $amounts = DB::selectOne('SELECT SUM(item_subtotal) AS invoice_item_subtotal, SUM(item_tax_total) AS invoice_item_tax_total,
                SUM(item_subtotal) + SUM(item_tax_total) AS invoice_total, SUM(item_discount) AS invoice_item_discount
            FROM ip_invoice_item_amounts WHERE item_id IN (SELECT item_id FROM ip_invoice_items WHERE invoice_id = ?)', [$invoice_id]);
        if (config_item('legacy_calculation')) {
            $itemSubtotal = $amounts->invoice_item_subtotal - $amounts->invoice_item_discount;
            $subtotal = $itemSubtotal + $amounts->invoice_item_tax_total;
            $total = self::calculate_discount($invoice_id, $subtotal, $decimals);
        } else {
            $itemSubtotal = $amounts->invoice_item_subtotal - $amounts->invoice_item_discount - $global_discount['item'];
            $total = $itemSubtotal + $amounts->invoice_item_tax_total;
        }
        $paidRow = DB::selectOne('SELECT SUM(payment_amount) AS invoice_paid FROM ip_payments WHERE invoice_id = ?', [$invoice_id]);
        $paid = $paidRow->invoice_paid ? (float) $paidRow->invoice_paid : 0;
        $data = [
            'invoice_id' => $invoice_id,
            'invoice_item_subtotal' => $itemSubtotal,
            'invoice_item_tax_total' => $amounts->invoice_item_tax_total,
            'invoice_total' => $total,
            'invoice_paid' => $paid,
            'invoice_balance' => $total - $paid,
        ];
        if (DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->exists()) {
            DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->update($data);
        } else {
            DB::table('ip_invoice_amounts')->insert($data);
        }
        self::calculate_invoice_taxes($invoice_id, $decimals);

        $invoice = Invoices::make()->get_by_id($invoice_id);
        $isCredit = ($invoice->creditinvoice_parent_id > 0);
        if ($invoice->invoice_balance == 0 && ($invoice->invoice_total != 0 || $isCredit)) {
            $payment = DB::table('ip_payments')->where('invoice_id', $invoice_id)->first();
            $method = ($payment->payment_method_id ? $payment->payment_method_id : 0);
            DB::table('ip_invoices')->where('invoice_id', $invoice_id)->update(['invoice_status_id' => 4, 'payment_method' => $method]);
            if (config_item('disable_read_only') == false && $invoice->invoice_status_id == get_setting('read_only_toggle')) {
                DB::table('ip_invoices')->where('invoice_id', $invoice_id)->update(['is_read_only' => 1]);
            }
        }
    }

    public static function calculate_discount($invoice_id, $invoice_total, int $decimals)
    {
        $invoice = DB::table('ip_invoices')->where('invoice_id', $invoice_id)->first();
        $total = (float) number_format((float) $invoice_total, $decimals, '.', '');
        $amount = (float) number_format((float) $invoice->invoice_discount_amount, $decimals, '.', '');
        $percent = (float) number_format((float) $invoice->invoice_discount_percent, $decimals, '.', '');
        $total -= $amount;

        return $total - round(($total / 100 * $percent), $decimals);
    }

    public static function calculate_invoice_taxes($invoice_id, int $decimals): void
    {
        $rates = config_item('legacy_calculation') ? InvoiceTaxRates::make()->where('invoice_id', $invoice_id)->get()->result() : null;
        if ($rates) {
            $amount = DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->first();
            foreach ($rates as $rate) {
                $value = $rate->include_item_tax
                    ? ($amount->invoice_item_subtotal + $amount->invoice_item_tax_total) * ($rate->invoice_tax_rate_percent / 100)
                    : $amount->invoice_item_subtotal * ($rate->invoice_tax_rate_percent / 100);
                DB::table('ip_invoice_tax_rates')->where('invoice_tax_rate_id', $rate->invoice_tax_rate_id)->update(['invoice_tax_rate_amount' => $value]);
            }
            DB::update('UPDATE ip_invoice_amounts SET invoice_tax_total = (SELECT SUM(invoice_tax_rate_amount) FROM ip_invoice_tax_rates WHERE invoice_id = ?) WHERE invoice_id = ?', [$invoice_id, $invoice_id]);
            $amount = DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->first();
            $total = $amount->invoice_item_subtotal + $amount->invoice_item_tax_total + $amount->invoice_tax_total;
            if (config_item('legacy_calculation')) {
                $total = self::calculate_discount($invoice_id, $total, $decimals);
            }
            DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->update(['invoice_total' => $total, 'invoice_balance' => $total - $amount->invoice_paid]);
        } else {
            DB::table('ip_invoice_amounts')->where('invoice_id', $invoice_id)->update(['invoice_tax_total' => '0.00']);
        }
    }
}

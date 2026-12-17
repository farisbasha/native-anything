<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** modules/payments/models/Mdl_payments.php */
final class Payments extends CiModel
{
    protected string $table = 'ip_payments';

    protected string $primaryKey = 'ip_payments.payment_id';

    protected function defaults(Builder $q): void
    {
        $q->selectRaw('SQL_CALC_FOUND_ROWS ip_payment_methods.*, ip_invoice_amounts.*, ip_clients.client_name, ip_clients.client_surname,
            ip_clients.client_title, ip_clients.client_id, ip_invoices.invoice_number, ip_invoices.invoice_date_created, ip_payments.*');
        $q->join('ip_invoices', 'ip_invoices.invoice_id', '=', 'ip_payments.invoice_id');
        $q->join('ip_clients', 'ip_clients.client_id', '=', 'ip_invoices.client_id');
        $q->join('ip_invoice_amounts', 'ip_invoice_amounts.invoice_id', '=', 'ip_invoices.invoice_id');
        $q->leftJoin('ip_payment_methods', 'ip_payment_methods.payment_method_id', '=', 'ip_payments.payment_method_id');
        $q->orderByRaw('ip_payments.payment_date DESC, ip_payments.payment_id DESC');
    }

    public function by_client($client_id): static
    {
        return $this->filter(fn (Builder $q) => $q->where('ip_clients.client_id', $client_id));
    }

    public function validation_rules(): array
    {
        return [
            'invoice_id' => ['field' => 'invoice_id', 'label' => trans('invoice'), 'rules' => 'required'],
            'payment_date' => ['field' => 'payment_date', 'label' => trans('date'), 'rules' => 'required'],
            'payment_amount' => ['field' => 'payment_amount', 'label' => trans('payment'), 'rules' => 'required|callback_validate_payment_amount'],
            'payment_method_id' => ['field' => 'payment_method_id', 'label' => trans('payment_method')],
            'payment_note' => ['field' => 'payment_note', 'label' => trans('note')],
        ];
    }

    public function validate_payment_amount($amount)
    {
        $amount = (float) standardize_amount($amount);
        $invoice = DB::table('ip_invoice_amounts')->where('invoice_id', $_POST['invoice_id'] ?? null)->first();
        if ($invoice == null) {
            return false;
        }
        $balance = (float) $invoice->invoice_balance;
        if ($paymentId = ($_POST['payment_id'] ?? null)) {
            $payment = DB::table('ip_payments')->where('payment_id', $paymentId)->first();
            $balance += (float) $payment->payment_amount;
        }
        if ($amount > $balance) {
            \App\Ci\FormValidation::instance($this)->set_message('validate_payment_amount', trans('payment_cannot_exceed_balance'));

            return false;
        }

        return true;
    }

    public function db_array(): array
    {
        $data = parent::db_array();
        $data['payment_date'] = date_to_mysql($data['payment_date']);
        $data['payment_amount'] = standardize_amount($data['payment_amount']);

        return $data;
    }

    /** save(): the payment, the invoice amounts again, the invoice paid when the payments reach its total */
    public function save($id = null, ?array $data = null)
    {
        $data ??= $this->db_array();
        $id = parent::save($id, $data);
        InvoiceAmounts::calculate($data['invoice_id'], ['item' => InvoiceAmounts::get_global_discount($data['invoice_id'])]);
        $invoice = DB::table('ip_invoice_amounts')->where('invoice_id', $data['invoice_id'])->first();
        if ($invoice == null) {
            return false;
        }
        if ((float) $invoice->invoice_paid >= (float) $invoice->invoice_total) {
            DB::table('ip_invoices')->where('invoice_id', $data['invoice_id'])->update(['invoice_status_id' => 4]);
        }
        InvoiceAmounts::calculate($data['invoice_id'], ['item' => InvoiceAmounts::get_global_discount($data['invoice_id'])]);

        return $id;
    }

    /** delete(): the payment, the invoice amounts again, a paid invoice back to sent */
    public function delete($id): void
    {
        $invoiceId = DB::table('ip_payments')->select('invoice_id')->where('payment_id', $id)->first()->invoice_id;
        parent::delete($id);
        InvoiceAmounts::calculate($invoiceId, ['item' => InvoiceAmounts::get_global_discount($invoiceId)]);
        $invoice = DB::table('ip_invoices')->select('invoice_status_id')->where('invoice_id', $invoiceId)->first();
        if ($invoice->invoice_status_id == 4) {
            DB::table('ip_invoices')->where('invoice_id', $invoiceId)->update(['invoice_status_id' => 2]);
        }
        delete_orphans();
    }

    public function prep_form($id = null)
    {
        if (! parent::prep_form($id)) {
            return false;
        }
        if (! $id) {
            $this->set_form_value('payment_date', date('Y-m-d'));
        }

        return true;
    }
}

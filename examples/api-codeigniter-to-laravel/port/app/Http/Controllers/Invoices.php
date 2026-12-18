<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\Invoices as InvoicesModel;
use App\Models\Lookups;

/** modules/invoices/controllers/Invoices.php (lists and the invoice page; writing invoices is not in scope) */
final class Invoices extends AdminController
{
    public function index(): never
    {
        $this->redirect('invoices/status/all');
    }

    public function status($status = 'all', $page = 0): CiResponse
    {
        $invoices = InvoicesModel::make();
        match ($status) {
            'draft' => $invoices->is_draft(),
            'sent' => $invoices->is_sent(),
            'viewed' => $invoices->is_viewed(),
            'paid' => $invoices->is_paid(),
            'overdue' => $invoices->is_overdue(),
            default => null,
        };
        $invoices->paginate(site_url('invoices/status/'.$status), $page);

        return $this->render('invoices.index', [
            'invoices' => $invoices->result(),
            'status' => $status,
            'filter_display' => true,
            'filter_placeholder' => trans('filter_invoices'),
            'filter_method' => 'filter_invoices',
            'invoice_statuses' => InvoicesModel::statuses(),
            'mdl_invoices' => $invoices,
        ]);
    }

    public function view($invoice_id): CiResponse
    {
        $model = InvoicesModel::make();
        $fields = Lookups::record_custom('invoice', null, $invoice_id);
        $invoice = $model->get_by_id($invoice_id);
        if (! $invoice) {
            $this->show404();
        }
        $invoice->invoice_password = decrypt_password($invoice->invoice_password);
        $customFields = Lookups::custom_fields('ip_invoice_custom');
        $customValues = Lookups::custom_values($customFields);
        foreach ($customFields as $field) {
            foreach ($fields as $value) {
                if ($value->invoice_custom_fieldid == $field->custom_field_id) {
                    $model->set_form_value('custom['.$field->custom_field_id.']', $value->invoice_custom_fieldvalue);
                    break;
                }
            }
        }
        $paymentCfExist = count(Lookups::custom_fields('ip_payment_custom')) > 0 ? 'yes' : 'no';
        $items = Lookups::invoice_items($invoice_id);

        $data = [
            'invoice' => $invoice,
            'items' => $items,
            'invoice_id' => $invoice_id,
            'einvoice' => get_einvoice_usage($invoice, $items),
            'change_user' => Lookups::change_user(),
            'tax_rates' => Lookups::tax_rates(),
            'invoice_tax_rates' => Lookups::invoice_tax_rates($invoice_id),
            'units' => Lookups::units(),
            'payment_methods' => Lookups::payment_methods(),
            'custom_fields' => $customFields,
            'custom_values' => $customValues,
            'custom_js_vars' => [
                'currency_symbol' => get_setting('currency_symbol'),
                'currency_symbol_placement' => get_setting('currency_symbol_placement'),
                'decimal_point' => get_setting('decimal_point'),
            ],
            'invoice_statuses' => InvoicesModel::statuses(),
            'payment_cf_exist' => $paymentCfExist,
            'legacy_calculation' => config_item('legacy_calculation'),
            'mdl_invoices' => $model,
            'mdl_payments' => \App\Models\Payments::make(),
        ];
        $data['modal_delete_invoice'] = view('invoices.modal_delete_invoice', $data)->render();
        $data['modal_add_invoice_tax'] = view('invoices.modal_add_invoice_tax', $data)->render();
        $data['modal_add_payment'] = view('payments.modal_add_payment', $data)->render();

        return $this->render($invoice->sumex_id ? 'invoices.view_sumex' : 'invoices.view', $data);
    }
}

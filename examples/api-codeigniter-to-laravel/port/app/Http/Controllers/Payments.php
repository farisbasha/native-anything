<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\Invoices;
use App\Models\Lookups;
use App\Models\Payments as PaymentsModel;

/** modules/payments/controllers/Payments.php */
final class Payments extends AdminController
{
    private PaymentsModel $payments;

    protected function boot(): void
    {
        parent::boot();
        $this->payments = PaymentsModel::make();
    }

    public function index($page = 0): CiResponse
    {
        $this->payments->paginate(site_url('payments/index'), $page);

        return $this->render('payments.index', [
            'filter_display' => true,
            'filter_placeholder' => trans('filter_payments'),
            'filter_method' => 'filter_payments',
            'payments' => $this->payments->result(),
            'mdl_payments' => $this->payments,
        ]);
    }

    public function form($id = null): CiResponse
    {
        if ($this->post('btn_cancel')) {
            $this->redirect('payments');
        }
        if ($this->payments->run_validation()) {
            $id = $this->payments->save($id);
            // Mdl_payment_custom::save_custom(): nothing to save without custom fields (the seed defines none)
            $this->redirect('payments');
        }
        if (! $this->post('btn_submit')) {
            $prep = $this->payments->prep_form($id);
            if ($id && ! $prep) {
                $this->show404();
            }
            Lookups::record_custom('payment', '`payment_id`', $id);
        }

        $openInvoices = Invoices::make()->is_open()->get()->result();
        $customFields = Lookups::custom_fields('ip_payment_custom');
        $customValues = Lookups::custom_values($customFields);
        Lookups::record_custom('payment', null, $id);

        $amounts = [];
        $methods = [];
        foreach ($openInvoices as $invoice) {
            $amounts['invoice'.$invoice->invoice_id] = format_amount($invoice->invoice_balance);
            $methods['invoice'.$invoice->invoice_id] = $invoice->payment_method;
        }
        $data = [
            'payment_id' => $id,
            'payment_methods' => Lookups::payment_methods(),
            'open_invoices' => $openInvoices,
            'custom_fields' => $customFields,
            'custom_values' => $customValues,
            'amounts' => json_encode($amounts),
            'invoice_payment_methods' => json_encode($methods),
            'mdl_payments' => $this->payments,
        ];
        if ($id) {
            $data['payment'] = PaymentsModel::make()->where('ip_payments.payment_id', $id)->get()->row();
        }

        return $this->render('payments.form', $data);
    }

    public function delete($id): never
    {
        $this->ensureValidPostRequest('payments');
        $this->payments->delete($id);
        $this->redirect('payments');
    }
}

<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\ClientNotes;
use App\Models\Clients as ClientsModel;
use App\Models\Invoices;
use App\Models\Lookups;
use App\Models\Payments;
use App\Models\Quotes;
use App\Models\UserClients;

/** modules/clients/controllers/Clients.php */
final class Clients extends AdminController
{
    private ClientsModel $clients;

    protected function boot(): void
    {
        parent::boot();
        $this->clients = ClientsModel::make();
    }

    public function index(): never
    {
        $this->redirect('clients/status/active');
    }

    public function status($status = 'active', $page = 0): CiResponse
    {
        if (in_array($status, ['active', 'inactive'], true)) {
            $this->clients->{'is_'.$status}();
        }
        $this->clients->with_total_balance()->paginate(site_url('clients/status/'.$status), $page);

        return $this->render('clients.index', [
            'records' => $this->clients->result(),
            'filter_display' => true,
            'filter_placeholder' => trans('filter_clients'),
            'filter_method' => 'filter_clients',
            'einvoicing' => get_setting('einvoicing'),
            'mdl_clients' => $this->clients,
        ]);
    }

    public function form($id = null): CiResponse
    {
        if ($this->post('btn_cancel')) {
            $this->redirect('clients');
        }
        $newClient = false;
        if ($this->post('is_update') == 0 && $this->post('client_name') != '') {
            if (ClientsModel::existsByName($this->post('client_name'), $this->post('client_surname'))) {
                $this->session()->set_flashdata('alert_error', trans('client_already_exists'));
                $this->redirect('clients/form');
            }
            $newClient = true;
        }

        if ($this->clients->run_validation()) {
            if ($_POST['client_title'] == CLIENT_TITLE_CUSTOM) {
                $_POST['client_title'] = $this->post('client_title_custom');
                $this->clients->set_form_value('client_title', $this->post('client_title_custom'));
            }
            if ($this->post('client_start_einvoicing') == '0') {
                $_POST['client_einvoicing_version'] = '';
                $this->clients->set_form_value('client_einvoicing_version', '');
            }
            $id = $this->clients->save($id);
            if ($newClient) {
                UserClients::make()->get_users_all_clients();
            }
            // Mdl_client_custom::save_custom(): true when no custom field is defined (the seed defines none)
            $this->redirect('clients/view/'.$id);
        }

        if ($id && ! $this->post('btn_submit')) {
            if (! $this->clients->prep_form($id)) {
                $this->show404();
            }
            $this->clients->set_form_value('is_update', true);
        }

        $customFields = Lookups::custom_fields('ip_client_custom');
        $customValues = Lookups::custom_values($customFields);
        Lookups::record_custom('client', null, $id);

        return $this->render('clients.form', [
            'client_id' => $id,
            'custom_fields' => $customFields,
            'custom_values' => $customValues,
            'countries' => get_country_list(trans('cldr')),
            'selected_country' => $this->clients->form_value('client_country') ?: get_setting('default_country'),
            'languages' => get_available_languages(),
            'client_title_choices' => [...CLIENT_TITLE_VALUES, CLIENT_TITLE_CUSTOM],
            'xml_templates' => [],
            'req_einvoicing' => get_setting('einvoicing'),
            'mdl_clients' => $this->clients,
        ]);
    }

    public function view($client_id, $activeTab = 'detail', $page = 0): CiResponse
    {
        if (! $this->clients->can_user_access($client_id)) {
            $this->showError(trans('access_denied'), 403);
        }
        $client = $this->clients->with_total()->with_total_balance()->with_total_paid()
            ->where('ip_clients.client_id', $client_id)->get()->row();
        if (! $client) {
            $this->show404();
        }

        // the page of each tab, kept in the session for 300 seconds while another tab is open
        $p = ['invoices' => 0, 'quotes' => 0, 'payments' => 0];
        $key = 'clientview';
        if ($activeTab == 'detail') {
            $this->session()->unmark_temp($key);
            unset($_SESSION[$key]);
        } else {
            if (isset($_SESSION[$key])) {
                $p = $_SESSION[$key];
            }
            $p[$activeTab] = $page;
            $_SESSION[$key] = $p;
            $this->session()->mark_as_temp($key);
        }

        $baseUrl = site_url('clients/view/'.$client_id);
        $invoices = Invoices::make()->by_client($client_id);
        $invoices->paginate($baseUrl.'/invoices', $p['invoices']);
        $quotes = Quotes::make()->by_client($client_id);
        $quotes->paginate($baseUrl.'/quotes', $p['quotes']);
        $payments = Payments::make()->by_client($client_id);
        $payments->paginate($baseUrl.'/payments', $p['payments']);

        $customFields = Lookups::record_custom('client', '`client_id`', $client_id);
        Lookups::record_custom('client', '`ip_client_custom`.`client_custom_id`', $client_id);

        $data = [
            'client' => $client,
            'client_notes' => ClientNotes::make()->where('client_id', $client_id)->get()->result(),
            'invoices' => $invoices->result(),
            'quotes' => $quotes->result(),
            'payments' => $payments->result(),
            'custom_fields' => $customFields,
            'quote_statuses' => Quotes::statuses(),
            'invoice_statuses' => Invoices::statuses(),
            'activeTab' => $activeTab,
            'req_einvoicing' => get_setting('einvoicing'),
            'mdl_client_custom' => new \App\Models\FormValues,
            'mdl_invoices' => $invoices,
            'mdl_quotes' => $quotes,
            'mdl_payments' => $payments,
        ];
        // Layout::buffer(): each partial is rendered with the data the earlier ones produced
        $data['invoice_table'] = view('invoices.partial_invoice_table', $data)->render();
        $data['quote_table'] = view('quotes.partial_quote_table', $data)->render();
        $data['payment_table'] = view('payments.partial_payments_table', $data)->render();
        $data['partial_notes'] = view('clients.partial_notes', $data)->render();

        return $this->render('clients.view', $data);
    }

    public function delete($client_id): never
    {
        $this->ensureValidPostRequest('clients/index');
        $this->clients->delete($client_id);
        $this->redirect('clients');
    }
}

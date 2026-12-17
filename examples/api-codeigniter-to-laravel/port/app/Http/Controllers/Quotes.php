<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\Lookups;
use App\Models\Quotes as QuotesModel;

/** modules/quotes/controllers/Quotes.php (lists and the quote page; writing quotes is not in scope) */
final class Quotes extends AdminController
{
    private const STATUSES = ['draft' => 1, 'sent' => 2, 'viewed' => 3, 'approved' => 4, 'rejected' => 5, 'canceled' => 6];

    public function index(): never
    {
        $this->redirect('quotes/status/all');
    }

    public function status($status = 'all', $page = 0): CiResponse
    {
        $quotes = QuotesModel::make();
        if (isset(self::STATUSES[$status])) {
            $quotes->status(self::STATUSES[$status]);
        }
        $quotes->paginate(site_url('quotes/status/'.$status), $page);

        return $this->render('quotes.index', [
            'quotes' => $quotes->result(),
            'status' => $status,
            'filter_display' => true,
            'filter_placeholder' => trans('filter_quotes'),
            'filter_method' => 'filter_quotes',
            'quote_statuses' => QuotesModel::statuses(),
            'mdl_quotes' => $quotes,
        ]);
    }

    public function view($quote_id): CiResponse
    {
        $model = QuotesModel::make();
        $fields = Lookups::record_custom('quote', null, $quote_id);
        Lookups::record_custom('quote', '`quote_id`', $quote_id);
        $quote = $model->get_by_id($quote_id);
        if (! $quote) {
            $this->show404();
        }
        $quote->quote_password = decrypt_password($quote->quote_password);
        $customFields = Lookups::custom_fields('ip_quote_custom');
        $customValues = Lookups::custom_values($customFields);
        foreach ($customFields as $field) {
            foreach ($fields as $value) {
                if ($value->quote_custom_fieldid == $field->custom_field_id) {
                    $model->set_form_value('custom['.$field->custom_field_id.']', $value->quote_custom_fieldvalue);
                    break;
                }
            }
        }
        $items = Lookups::quote_items($quote_id);

        $data = [
            'quote' => $quote,
            'items' => $items,
            'quote_id' => $quote_id,
            'einvoice' => get_einvoice_usage($quote, $items),
            'change_user' => Lookups::change_user(),
            'units' => Lookups::units(),
            'tax_rates' => Lookups::tax_rates(),
            'quote_tax_rates' => Lookups::quote_tax_rates($quote_id),
            'quote_statuses' => QuotesModel::statuses(),
            'custom_fields' => $customFields,
            'custom_values' => $customValues,
            'custom_js_vars' => [
                'currency_symbol' => get_setting('currency_symbol'),
                'currency_symbol_placement' => get_setting('currency_symbol_placement'),
                'decimal_point' => get_setting('decimal_point'),
            ],
            'legacy_calculation' => config_item('legacy_calculation'),
            'mdl_quotes' => $model,
        ];
        $data['modal_delete_quote'] = view('quotes.modal_delete_quote', $data)->render();
        $data['modal_add_quote_tax'] = view('quotes.modal_add_quote_tax', $data)->render();

        return $this->render('quotes.view', $data);
    }
}

<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\InvoiceAmounts;
use App\Models\Invoices;
use App\Models\Lookups;
use App\Models\QuoteAmounts;
use App\Models\Quotes;

/** modules/dashboard/controllers/Dashboard.php: totals per status for the period settings, the last ten, the overdue */
final class Dashboard extends AdminController
{
    public function index(): CiResponse
    {
        $quotePeriod = get_setting('quote_overview_period');
        $invoicePeriod = get_setting('invoice_overview_period');

        return $this->render('dashboard.index', [
            'invoice_status_totals' => InvoiceAmounts::get_status_totals($invoicePeriod),
            'quote_status_totals' => QuoteAmounts::get_status_totals($quotePeriod),
            'invoice_status_period' => str_replace('-', '_', $invoicePeriod),
            'quote_status_period' => str_replace('-', '_', $quotePeriod),
            'invoices' => Invoices::make()->limit(10)->get()->result(),
            'quotes' => Quotes::make()->limit(10)->get()->result(),
            'invoice_statuses' => Invoices::statuses(),
            'quote_statuses' => Quotes::statuses(),
            'overdue_invoices' => Invoices::make()->is_overdue()->get()->result(),
            'projects' => Lookups::latest_projects(),
            'tasks' => Lookups::latest_tasks(),
            'task_statuses' => Lookups::task_statuses(),
        ]);
    }
}

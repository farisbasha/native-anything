<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\Invoices;
use App\Models\Quotes;
use App\Models\UserClients;

/**
 * modules/guest/controllers/Guest.php behind Guest_Controller: a guest (user type 2) with at least one client; a guest
 * without a client gets the 403 page "guest_account_denied". The client portal pages are not in this port's scope: a
 * guest with clients gets the original's page layout_guest, which is not ported, so this answers its 404.
 */
final class Guest extends UserController
{
    /** @var array<string, string> */
    private array $userClients = [];

    protected function boot(): void
    {
        parent::boot();
        $this->requireUser('user_type', 2);
        $clients = UserClients::make()->assigned_to($this->session()->userdata('user_id'))->get()->result();
        if (! $clients) {
            $this->showError(trans('guest_account_denied'), 403);
        }
        foreach ($clients as $client) {
            $this->userClients[$client->client_id] = $client->client_id;
        }
        $this->filterInput();
    }

    public function index(): CiResponse
    {
        $this->show404();
    }
}

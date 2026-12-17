<?php

namespace App\Http\Controllers;

use App\Ci\CiResponse;
use App\Models\ClientNotes;
use App\Models\Clients;
use Illuminate\Database\Query\Builder;

/** modules/clients/controllers/Ajax.php: AJAX only (a plain request gets an empty answer), its JSON printed as text/html */
final class ClientsAjax extends AdminController
{
    protected bool $ajaxController = true;

    public function dispatch(string $method): CiResponse
    {
        return $this->{$method}();
    }

    private function json($response): CiResponse
    {
        return $this->display(json_encode($response));
    }

    private function name_query(): CiResponse
    {
        $response = [];
        $query = $_GET['query'] ?? null;
        $permissive = $_GET['permissive_search_clients'] ?? null;
        $out = '';
        if (empty($query)) {
            // the original prints the empty list and goes on
            $out .= json_encode($response);
        }
        $pattern = ($permissive ? '%' : '').str_replace(['%', '_'], '', (string) $query).'%';
        $clients = Clients::make()
            ->direct(fn (Builder $q) => $q->where('client_active', 1)
                ->having('client_name', 'LIKE', $pattern)
                ->orHaving('client_surname', 'LIKE', $pattern)
                ->orHaving('client_fullname', 'LIKE', $pattern)
                ->orderBy('client_name'))
            ->get()->result();
        foreach ($clients as $client) {
            $response[] = ['id' => $client->client_id, 'text' => htmlsc(format_client($client, false))];
        }

        return $this->display($out.json_encode($response));
    }

    private function get_latest(): CiResponse
    {
        $response = [];
        $clients = Clients::make()
            ->direct(fn (Builder $q) => $q->where('client_active', 1)->limit(5)->orderBy('client_date_created'))
            ->get()->result();
        foreach ($clients as $client) {
            $response[] = ['id' => $client->client_id, 'text' => htmlsc(format_client($client, false))];
        }

        return $this->json($response);
    }

    private function save_client_note(): CiResponse
    {
        $notes = ClientNotes::make();
        if ($notes->run_validation()) {
            $notes->save();
            $response = ['success' => 1, 'new_token' => $this->ci->csrfHash];
        } else {
            $response = ['success' => 0, 'new_token' => $this->ci->csrfHash, 'validation_errors' => json_errors()];
        }

        return $this->json($response);
    }

    private function load_client_notes(): CiResponse
    {
        return $this->display(view('clients.partial_notes', [
            'client_notes' => ClientNotes::make()->where('client_id', $this->post('client_id'))->get()->result(),
        ])->render());
    }

    private function delete_client_note(): CiResponse
    {
        $success = 0;
        $id = $this->post('client_note_id');
        if (ClientNotes::make()->get_by_id($id) || empty($id)) {
            ClientNotes::make()->delete($id);
            $success = 1;
        }

        return $this->display(json_encode(['success' => $success]));
    }
}

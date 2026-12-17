<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;

/** modules/clients/models/Mdl_client_notes.php */
final class ClientNotes extends CiModel
{
    protected string $table = 'ip_client_notes';

    protected string $primaryKey = 'ip_client_notes.client_note_id';

    protected function defaults(Builder $q): void
    {
        $q->orderByRaw('ip_client_notes.client_note_date DESC');
    }

    public function validation_rules(): array
    {
        return [
            'client_id' => ['field' => 'client_id', 'label' => trans('client'), 'rules' => 'required'],
            'client_note' => ['field' => 'client_note', 'label' => trans('note'), 'rules' => 'required'],
        ];
    }

    public function db_array(): array
    {
        $data = parent::db_array();
        $data['client_note_date'] = date('Y-m-d');

        return $data;
    }
}

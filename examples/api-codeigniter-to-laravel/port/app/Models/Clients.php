<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** modules/clients/models/Mdl_clients.php */
final class Clients extends CiModel
{
    protected string $table = 'ip_clients';

    protected string $primaryKey = 'ip_clients.client_id';

    protected ?string $dateCreatedField = 'client_date_created';

    protected ?string $dateModifiedField = 'client_date_modified';

    protected function defaults(Builder $q): void
    {
        $q->selectRaw('SQL_CALC_FOUND_ROWS ip_clients.*, CONCAT(ip_clients.client_name, " ", ip_clients.client_surname) as client_fullname');
        $q->orderBy(get_setting('sort_clients_by_surname') == '1' ? 'ip_clients.client_surname' : 'ip_clients.client_name');
    }

    public function with_total(): static
    {
        return $this->filter(fn (Builder $q) => $q->selectRaw('IFnull((SELECT SUM(invoice_total) FROM ip_invoice_amounts WHERE invoice_id IN (SELECT invoice_id FROM ip_invoices WHERE ip_invoices.client_id = ip_clients.client_id)), 0) AS client_invoice_total'));
    }

    public function with_total_paid(): static
    {
        return $this->filter(fn (Builder $q) => $q->selectRaw('IFnull((SELECT SUM(invoice_paid) FROM ip_invoice_amounts WHERE invoice_id IN (SELECT invoice_id FROM ip_invoices WHERE ip_invoices.client_id = ip_clients.client_id)), 0) AS client_invoice_paid'));
    }

    public function with_total_balance(): static
    {
        return $this->filter(fn (Builder $q) => $q->selectRaw('IFnull((SELECT SUM(invoice_balance) FROM ip_invoice_amounts WHERE invoice_id IN (SELECT invoice_id FROM ip_invoices WHERE ip_invoices.client_id = ip_clients.client_id)), 0) AS client_invoice_balance'));
    }

    public function is_active(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('client_active', 1));
    }

    public function is_inactive(): static
    {
        return $this->filter(fn (Builder $q) => $q->where('client_active', 0));
    }

    public function can_user_access($client_id): bool
    {
        $type = (int) ci_session()->userdata('user_type');
        if ($type === 1) {
            return true;
        }
        if ($type === 2) {
            $ids = array_map('intval', array_column(UserClients::make()->assigned_to((int) ci_session()->userdata('user_id'))->get()->result(), 'client_id'));

            return in_array((int) $client_id, $ids, true);
        }

        return false;
    }

    public function validation_rules(): array
    {
        return [
            'client_title' => ['field' => 'client_title', 'label' => trans('client_title')],
            'client_name' => ['field' => 'client_name', 'label' => trans('client_name'), 'rules' => 'required'],
            'client_surname' => ['field' => 'client_surname', 'label' => trans('client_surname')],
            'client_active' => ['field' => 'client_active'],
            'client_language' => ['field' => 'client_language', 'label' => trans('language'), 'rules' => 'trim'],
            'client_address_1' => ['field' => 'client_address_1'],
            'client_address_2' => ['field' => 'client_address_2'],
            'client_city' => ['field' => 'client_city'],
            'client_state' => ['field' => 'client_state'],
            'client_zip' => ['field' => 'client_zip'],
            'client_country' => ['field' => 'client_country', 'rules' => 'trim'],
            'client_phone' => ['field' => 'client_phone'],
            'client_fax' => ['field' => 'client_fax'],
            'client_mobile' => ['field' => 'client_mobile'],
            'client_email' => ['field' => 'client_email', 'label' => trans('email_address'), 'rules' => 'trim|valid_email'],
            'client_web' => ['field' => 'client_web'],
            'client_company' => ['field' => 'client_company'],
            'client_vat_id' => ['field' => 'client_vat_id'],
            'client_tax_code' => ['field' => 'client_tax_code'],
            'client_invoicing_contact' => ['field' => 'client_invoicing_contact', 'rules' => 'trim'],
            'client_einvoicing_version' => ['field' => 'client_einvoicing_version', 'rules' => 'callback_validate_einvoicing_version'],
            'client_einvoicing_active' => ['field' => 'client_einvoicing_active'],
            'client_birthdate' => ['field' => 'client_birthdate', 'rules' => 'callback_convert_date'],
            'client_gender' => ['field' => 'client_gender'],
            'client_avs' => ['field' => 'client_avs', 'label' => trans('sumex_ssn'), 'rules' => 'callback_fix_avs'],
            'client_insurednumber' => ['field' => 'client_insurednumber', 'label' => trans('sumex_insurednumber')],
            'client_veka' => ['field' => 'client_veka', 'label' => trans('sumex_veka')],
        ];
    }

    public function fix_avs($input)
    {
        if ($input != '') {
            if (preg_match('/(\d{3})\.(\d{4})\.(\d{4})\.(\d{2})/', $input, $m)) {
                return $m[1].$m[2].$m[3].$m[4];
            }
            if (preg_match('/^\d{13}$/', $input)) {
                return $input;
            }
        }

        return '';
    }

    public function convert_date($input)
    {
        return $input == '' ? '' : date_to_mysql($input);
    }

    /** e-invoicing versions are the XML templates of the original (not in this port's scope): only "none" is accepted */
    public function validate_einvoicing_version($version)
    {
        if (empty($version)) {
            return true;
        }
        \App\Ci\FormValidation::instance($this)->set_message('validate_einvoicing_version', trans('einvoicing_version_invalid'));

        return false;
    }

    public function db_array(): array
    {
        $data = parent::db_array();
        if (! isset($data['client_active'])) {
            $data['client_active'] = 0;
        }

        return $data;
    }

    /** delete(): the row, then the orphans (orphan_helper) */
    public function delete($id): void
    {
        parent::delete($id);
        delete_orphans();
    }

    public static function existsByName($name, $surname): bool
    {
        return DB::table('ip_clients')->where('client_name', $name)->where('client_surname', $surname)->exists();
    }
}

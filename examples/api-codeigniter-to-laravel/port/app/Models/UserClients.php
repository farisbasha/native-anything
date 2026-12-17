<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** modules/user_clients/models/Mdl_user_clients.php */
final class UserClients extends CiModel
{
    protected string $table = 'ip_user_clients';

    protected string $primaryKey = 'ip_user_clients.user_client_id';

    protected function defaults(Builder $q): void
    {
        $q->selectRaw('ip_user_clients.*, ip_users.user_name, ip_clients.client_name, ip_clients.client_surname');
        $q->join('ip_users', 'ip_users.user_id', '=', 'ip_user_clients.user_id');
        $q->join('ip_clients', 'ip_clients.client_id', '=', 'ip_user_clients.client_id');
        $q->orderBy('ip_clients.client_name');
    }

    public function assigned_to($user_id): static
    {
        return $this->filter(fn (Builder $q) => $q->where('ip_user_clients.user_id', $user_id));
    }

    /** get_users_all_clients(): every user with "all clients" gets the clients not yet assigned to them */
    public function get_users_all_clients(): void
    {
        $users = DB::select('SELECT SQL_CALC_FOUND_ROWS ip_users.* FROM `ip_users` WHERE `user_all_clients` = 1 ORDER BY `ip_users`.`user_name`');
        foreach ($users as $user) {
            $assigned = array_column(self::make()->assigned_to($user->user_id)->get()->result(), 'client_id');
            $clients = Clients::make()->is_active();
            if ($assigned !== []) {
                $clients->direct(fn (Builder $q) => $q->whereNotIn('ip_clients.client_id', $assigned));
            }
            foreach ($clients->get()->result() as $client) {
                DB::table('ip_user_clients')->insert(['user_id' => $user->user_id, 'client_id' => $client->client_id]);
            }
        }
    }
}

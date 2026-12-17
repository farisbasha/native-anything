<?php

namespace App\Models;

use Illuminate\Support\Facades\DB;

/**
 * The small read-only models the scoped pages list: tax rates, units, payment methods, invoice and quote items with their
 * amounts, the invoice and quote taxes, the custom fields and their values, the latest projects and tasks.
 */
final class Lookups
{
    public static function tax_rates(): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_tax_rates` ORDER BY `ip_tax_rates`.`tax_rate_percent`');
    }

    public static function units(): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_units` ORDER BY `ip_units`.`unit_name`');
    }

    public static function payment_methods(): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_payment_methods`');
    }

    public static function invoice_items($invoice_id): array
    {
        return DB::select('SELECT `ip_invoice_item_amounts`.*, `ip_products`.*, `ip_invoice_items`.*,
                `item_tax_rates`.`tax_rate_percent` AS `item_tax_rate_percent`, `item_tax_rates`.`tax_rate_name` AS `item_tax_rate_name`
            FROM `ip_invoice_items`
            LEFT JOIN `ip_invoice_item_amounts` ON `ip_invoice_item_amounts`.`item_id` = `ip_invoice_items`.`item_id`
            LEFT JOIN `ip_tax_rates` AS `item_tax_rates` ON `item_tax_rates`.`tax_rate_id` = `ip_invoice_items`.`item_tax_rate_id`
            LEFT JOIN `ip_products` ON `ip_products`.`product_id` = `ip_invoice_items`.`item_product_id`
            WHERE `invoice_id` = ? ORDER BY `ip_invoice_items`.`item_order`', [$invoice_id]);
    }

    public static function quote_items($quote_id): array
    {
        return DB::select('SELECT `ip_quote_item_amounts`.*, `ip_products`.*, `ip_quote_items`.*,
                `item_tax_rates`.`tax_rate_percent` AS `item_tax_rate_percent`, `item_tax_rates`.`tax_rate_name` AS `item_tax_rate_name`
            FROM `ip_quote_items`
            LEFT JOIN `ip_quote_item_amounts` ON `ip_quote_item_amounts`.`item_id` = `ip_quote_items`.`item_id`
            LEFT JOIN `ip_tax_rates` AS `item_tax_rates` ON `item_tax_rates`.`tax_rate_id` = `ip_quote_items`.`item_tax_rate_id`
            LEFT JOIN `ip_products` ON `ip_products`.`product_id` = `ip_quote_items`.`item_product_id`
            WHERE `quote_id` = ? ORDER BY `ip_quote_items`.`item_order`', [$quote_id]);
    }

    public static function invoice_tax_rates($invoice_id): array
    {
        return DB::select('SELECT `ip_tax_rates`.`tax_rate_name` AS `invoice_tax_rate_name`, `ip_tax_rates`.`tax_rate_percent` AS `invoice_tax_rate_percent`,
                `ip_invoice_tax_rates`.* FROM `ip_invoice_tax_rates`
            JOIN `ip_tax_rates` ON `ip_tax_rates`.`tax_rate_id` = `ip_invoice_tax_rates`.`tax_rate_id` WHERE `invoice_id` = ?', [$invoice_id]);
    }

    public static function quote_tax_rates($quote_id): array
    {
        return DB::select('SELECT `ip_tax_rates`.`tax_rate_name` AS `quote_tax_rate_name`, `ip_tax_rates`.`tax_rate_percent` AS `quote_tax_rate_percent`,
                `ip_quote_tax_rates`.* FROM `ip_quote_tax_rates`
            JOIN `ip_tax_rates` ON `ip_tax_rates`.`tax_rate_id` = `ip_quote_tax_rates`.`tax_rate_id` WHERE `quote_id` = ?', [$quote_id]);
    }

    /** Mdl_custom_fields::by_table() */
    public static function custom_fields(string $table): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS ip_custom_fields.* FROM `ip_custom_fields` WHERE `custom_field_table` = ?
            ORDER BY `custom_field_table` ASC, `custom_field_order` ASC, `custom_field_label` ASC', [$table]);
    }

    /** Mdl_custom_values::get_by_fid() for the choice fields (custom_value_fields()) */
    public static function custom_values(array $customFields): array
    {
        $values = [];
        foreach ($customFields as $field) {
            if (in_array($field->custom_field_type, ['SINGLE-CHOICE', 'MULTIPLE-CHOICE'])) {
                $values[$field->custom_field_id] = DB::select('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_custom_values` WHERE `custom_values_field` = ?',
                    [$field->custom_field_id]);
            }
        }

        return $values;
    }

    /**
     * The stored custom values of one record (ip_client_custom, ip_invoice_custom, ...) with their field, by the record's id:
     * Mdl_client_custom::get_by_clid(), Mdl_invoice_custom::by_id(), Mdl_payment_custom::get_by_payid(), ...
     */
    public static function record_custom(string $kind, ?string $where, $id): array
    {
        $table = "ip_{$kind}_custom";
        $sql = "SELECT SQL_CALC_FOUND_ROWS {$table}.*, ip_custom_fields.* FROM `{$table}`
            JOIN `ip_custom_fields` ON `{$table}`.`{$kind}_custom_fieldid` = `ip_custom_fields`.`custom_field_id`
            WHERE ".($where ?? "`{$table}`.`{$kind}_id`").($id === null ? ' IS NULL' : ' = ?').'
            ORDER BY `custom_field_table` ASC, `custom_field_order` ASC, `custom_field_label` ASC';

        return DB::select($sql, $id === null ? [] : [$id]);
    }

    public static function latest_projects(): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_projects` LEFT JOIN `ip_clients` ON `ip_clients`.`client_id` = `ip_projects`.`client_id`
            ORDER BY `ip_projects`.`project_id` DESC, `ip_projects`.`project_id`');
    }

    public static function latest_tasks(): array
    {
        return DB::select('SELECT SQL_CALC_FOUND_ROWS *, (CASE WHEN DATEDIFF(NOW(), task_finish_date) > 0 THEN 1 ELSE 0 END) is_overdue
            FROM `ip_tasks` LEFT JOIN `ip_projects` ON `ip_projects`.`project_id` = `ip_tasks`.`project_id`
            ORDER BY `ip_tasks`.`task_id` DESC, `ip_projects`.`project_name`, `ip_tasks`.`task_name`');
    }

    public static function task_statuses(): array
    {
        return [
            '1' => ['label' => trans('not_started'), 'class' => 'draft'],
            '2' => ['label' => trans('in_progress'), 'class' => 'viewed'],
            '3' => ['label' => trans('complete'), 'class' => 'sent'],
            '4' => ['label' => trans('invoiced'), 'class' => 'paid'],
        ];
    }

    /** the number of active administrators, summed by user type (> 1 shows "change user") */
    public static function change_user(): bool
    {
        return DB::selectOne('SELECT SUM(`user_type`) AS `user_type` FROM `ip_users` WHERE `user_type` = 1 AND `user_active` = 1')->user_type > 1;
    }

    public static function user($user_id)
    {
        return DB::selectOne('SELECT SQL_CALC_FOUND_ROWS ip_users.* FROM `ip_users` WHERE `ip_users`.`user_id` = ? ORDER BY `ip_users`.`user_name`', [$user_id]);
    }
}

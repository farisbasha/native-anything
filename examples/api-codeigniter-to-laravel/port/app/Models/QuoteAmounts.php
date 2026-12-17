<?php

namespace App\Models;

use Illuminate\Support\Facades\DB;

/** modules/quotes/models/Mdl_quote_amounts.php: the dashboard's totals per status for a period */
final class QuoteAmounts
{
    private const STATUS_TOTALS = [
            'this-month' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND MONTH(ip_quotes.quote_date_created) = MONTH(NOW()) AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW()) GROUP BY ip_quotes.quote_status_id',
            'last-month' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND MONTH(ip_quotes.quote_date_created) = MONTH(NOW() - INTERVAL 1 MONTH) AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW()) GROUP BY ip_quotes.quote_status_id',
            'this-quarter' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND QUARTER(ip_quotes.quote_date_created) = QUARTER(NOW()) AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW()) GROUP BY ip_quotes.quote_status_id',
            'last-quarter' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND QUARTER(ip_quotes.quote_date_created) = QUARTER(NOW() - INTERVAL 1 QUARTER) AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW()) GROUP BY ip_quotes.quote_status_id',
            'this-year' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW()) GROUP BY ip_quotes.quote_status_id',
            'last-year' => 'SELECT quote_status_id, SUM(quote_total) AS sum_total, COUNT(*) AS num_total FROM ip_quote_amounts JOIN ip_quotes ON ip_quotes.quote_id = ip_quote_amounts.quote_id AND YEAR(ip_quotes.quote_date_created) = YEAR(NOW() - INTERVAL 1 YEAR) GROUP BY ip_quotes.quote_status_id',
    ];

    public static function get_status_totals($period = ''): array
    {
        $sql = self::STATUS_TOTALS[$period] ?? self::STATUS_TOTALS['this-month'];
        $results = array_map(fn ($row) => (array) $row, DB::select($sql));
        $return = [];
        foreach (Quotes::statuses() as $key => $status) {
            $return[$key] = [
                'quote_status_id' => $key,
                'class' => $status['class'],
                'label' => $status['label'],
                'href' => $status['href'],
                'sum_total' => 0,
                'num_total' => 0,
            ];
        }
        foreach ($results as $result) {
            $return[$result['quote_status_id']] = array_merge($return[$result['quote_status_id']], $result);
        }

        return $return;
    }
}

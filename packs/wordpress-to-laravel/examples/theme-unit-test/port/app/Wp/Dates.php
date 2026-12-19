<?php

namespace App\Wp;

/**
 * Dates as WordPress writes them on this site (timezone UTC, date_format "F j, Y", time_format "g:i a"), from the export's
 * "Y-m-d H:i:s" strings. GPL-2.0-or-later, see LICENSE.
 */
final class Dates
{
    private static function at(string $d): \DateTimeImmutable
    {
        return new \DateTimeImmutable($d, new \DateTimeZone('UTC'));
    }

    /** "F j, Y": January 7, 2012 */
    public static function date(string $d): string
    {
        return self::at($d)->format('F j, Y');
    }

    /** "g:i a": 10:18 am */
    public static function time(string $d): string
    {
        return self::at($d)->format('g:i a');
    }

    /** DATE_W3C in UTC: 2012-01-07T07:07:21+00:00 */
    public static function iso(string $d): string
    {
        return str_replace(' ', 'T', $d).'+00:00';
    }

    /** "2012-01-07T07:07:21Z", as the Atom and RDF feeds write a GMT date */
    public static function isoZ(string $gmt): string
    {
        return str_replace(' ', 'T', $gmt).'Z';
    }

    /** "F Y": January 2012 */
    public static function month(string $y, string $m): string
    {
        return self::at("$y-$m-01")->format('F Y');
    }

    /** RFC 822 for RSS: Sat, 07 Jan 2012 07:07:21 +0000 */
    public static function rfc822(string $d): string
    {
        return self::at($d)->format('D, d M Y H:i:s +0000');
    }
}

<?php

/*
 * The original's helper functions (application/helpers/*, CodeIgniter's url helper), as plain functions with the same names
 * and the same output. Helpers whose name starts with "_" echo in the original; the port's Blade views echo instead, so the
 * port keeps the returning form: trans() for _trans(), {{ }} for _htmlsc(), core_asset() for _core_asset(),
 * theme_asset() for _theme_asset(), ci_csrf_field() for _csrf_field(); check_select() returns its attribute.
 *
 * This file is loaded before Composer's autoloader (public/index.php, artisan): Laravel's own trans() is declared only when
 * no trans() exists, so the original's trans() wins.
 */

use App\Ci\Ci;
use App\Ci\Session;

/** Values of the original's ipconfig.php after its setup (no secret here): the environment wins, as with its Dotenv. */
const IPCONFIG_DEFAULTS = [
    'ENABLE_DEBUG' => 'false',
    'X_FRAME_OPTIONS' => 'SAMEORIGIN',
    'ENABLE_X_CONTENT_TYPE_OPTIONS' => 'true',
    'SESS_COOKIE_NAME' => 'ip_session',
    'SESS_REGENERATE_DESTROY' => 'true',
    'SESS_EXPIRATION' => '864000',
    'SESS_MATCH_IP' => 'true',
    'DISABLE_SETUP' => 'true',
    'SETUP_COMPLETED' => 'true',
    'REMOVE_INDEXPHP' => 'false',
    'LEGACY_CALCULATION' => 'true',
    'ENABLE_INVOICE_DELETION' => 'false',
    'DISABLE_READ_ONLY' => 'false',
];

function ip_env(string $key, $default = null)
{
    $value = $_SERVER[$key] ?? $_ENV[$key] ?? getenv($key);
    if ($value !== false && $value !== null) {
        return $value;
    }

    return IPCONFIG_DEFAULTS[$key] ?? $default;
}

function ip_env_bool(string $key, string $default = 'false'): bool
{
    return ip_env($key, $default) === 'true';
}

function ci(): Ci
{
    return Ci::get();
}

function ci_session(): Session
{
    return Ci::get()->session;
}

/** config_item() for the few configuration values the scoped pages read. */
function config_item(string $item)
{
    return match ($item) {
        'csrf_token_name' => '_ip_csrf',
        'legacy_calculation' => ip_env_bool('LEGACY_CALCULATION', 'true'),
        'enable_invoice_deletion' => ip_env_bool('ENABLE_INVOICE_DELETION'),
        'disable_read_only' => ip_env_bool('DISABLE_READ_ONLY'),
        default => null,
    };
}

// ---- url_helper -----------------------------------------------------------------------------------------------------

function ci_base_url_slash(): string
{
    return rtrim((string) ip_env('IP_URL', ''), '/').'/';
}

function ci_index_page(): string
{
    return ip_env_bool('REMOVE_INDEXPHP') ? '' : 'index.php';
}

function site_url($uri = ''): string
{
    if (empty($uri)) {
        return ci_base_url_slash().ci_index_page();
    }
    $uri = ltrim(is_array($uri) ? implode('/', $uri) : (string) $uri, '/');
    $index = ci_index_page();

    return ci_base_url_slash().($index === '' ? '' : $index.'/').$uri;
}

function base_url($uri = ''): string
{
    return ci_base_url_slash().ltrim(is_array($uri) ? implode('/', $uri) : (string) $uri, '/');
}

function uri_string(): string
{
    return Ci::get()->uriString;
}

function current_url(): string
{
    return site_url(uri_string());
}

/** $this->uri->segment($n) */
function uri_segment(int $n, $noResult = null)
{
    return Ci::get()->segments[$n] ?? $noResult;
}

// ---- trans_helper, echo_helper --------------------------------------------------------------------------------------

function trans($line, ?string $id = '', $default = null)
{
    $lang_string = Ci::get()->line((string) $line);
    if (empty($lang_string)) {
        $lang_string = $default != null ? $default : $line;
    }
    if ($id != '') {
        $lang_string = '<label for="'.$id.'">'.$lang_string.'</label>';
    }

    return $lang_string;
}

function htmlsc($output): ?string
{
    if (null !== $output) {
        return htmlspecialchars($output, ENT_QUOTES | ENT_IGNORE);
    }

    return $output;
}

/** _htmlsc(): nothing for a value == null, the escaped text otherwise */
function htmlsc_echo($output): string
{
    if ($output == null) {
        return '';
    }

    return htmlspecialchars($output, ENT_QUOTES | ENT_IGNORE);
}

function ci_csrf_field(): string
{
    return '<input type="hidden" name="_ip_csrf" value="'.Ci::get()->csrfHash.'">';
}

function csrf_hash(): string
{
    return Ci::get()->csrfHash;
}

function theme_asset(string $asset): string
{
    $asset = ip_env_bool('ENABLE_DEBUG') ? strtr($asset, ['.min.' => '.']) : $asset;

    return base_url().'assets/'.get_setting('system_theme', 'invoiceplane').'/'.$asset.'?v='.get_setting('current_version');
}

function core_asset(string $asset): string
{
    $asset = ip_env_bool('ENABLE_DEBUG') ? strtr($asset, ['.min.' => '.']) : $asset;

    return base_url().'assets/core/'.$asset.'?v='.get_setting('current_version');
}

// ---- settings_helper ------------------------------------------------------------------------------------------------

function get_setting($setting_key, $default = '', $escape = false)
{
    $value = Ci::get()->setting($setting_key, $default);

    return $escape ? htmlsc($value) : $value;
}

function check_select($value1, $value2 = null, $operator = '==', $checked = false): string
{
    $select = $checked ? 'checked="checked"' : 'selected="selected"';
    if (is_bool($value1) && $value2 === null) {
        return $value1 ? $select : '';
    }
    $selected = match ($operator) {
        '==' => $value1 == $value2,
        '!=' => $value1 != $value2,
        'e', '!e' => empty($value1),
        default => (bool) $value1,
    };

    return $selected ? $select : '';
}

// ---- number_helper --------------------------------------------------------------------------------------------------

function format_currency($amount): string
{
    $symbol = get_setting('currency_symbol');
    $placement = get_setting('currency_symbol_placement');
    $thousands = get_setting('thousands_separator');
    $point = get_setting('decimal_point');
    $decimals = $point ? (int) get_setting('tax_rate_decimal_places') : 0;
    $amount = (float) (is_numeric($amount) ? $amount : standardize_amount($amount));
    if ($placement == 'before') {
        return $symbol.number_format($amount, $decimals, $point, $thousands);
    }
    if ($placement == 'afterspace') {
        return number_format($amount, $decimals, $point, $thousands).'&nbsp;'.$symbol;
    }

    return number_format($amount, $decimals, $point, $thousands).$symbol;
}

function format_amount($amount = null)
{
    if ($amount) {
        $point = get_setting('decimal_point');
        $decimals = $point ? (int) get_setting('tax_rate_decimal_places') : 0;
        $amount = (float) (is_numeric($amount) ? $amount : standardize_amount($amount));

        return number_format($amount, $decimals, $point, get_setting('thousands_separator'));
    }

    return null;
}

function format_quantity($amount = null)
{
    if ($amount) {
        $point = get_setting('decimal_point');
        $decimals = $point ? (int) get_setting('default_item_decimals') : 0;
        $amount = is_numeric($amount) ? $amount : standardize_amount($amount);

        return number_format($amount, $decimals, $point, get_setting('thousands_separator'));
    }

    return null;
}

function standardize_amount($amount)
{
    if ($amount && ! is_numeric($amount)) {
        $thousands = get_setting('thousands_separator');
        $point = get_setting('decimal_point');
        if ($thousands == '.' && ! mb_substr_count($amount, ',') && mb_substr_count($amount, '.') > 1) {
            $amount[mb_strrpos($amount, '.')] = ',';
        }
        $amount = $thousands ? strtr($amount, [$thousands => '', $point => '.']) : strtr($amount, [$point => '.']);
    }

    return $amount;
}

// ---- date_helper ----------------------------------------------------------------------------------------------------

function date_formats(): array
{
    $formats = [];
    foreach ([
        'd/m/Y' => 'dd/mm/yyyy', 'd-m-Y' => 'dd-mm-yyyy', 'd-M-Y' => 'dd-M-yyyy', 'd.m.Y' => 'dd.mm.yyyy',
        'j.n.Y' => 'd.m.yyyy', 'd M,Y' => 'dd M,yyyy', 'm/d/Y' => 'mm/dd/yyyy', 'm-d-Y' => 'mm-dd-yyyy',
        'm.d.Y' => 'mm.dd.yyyy', 'Y/m/d' => 'yyyy/mm/dd', 'Y-m-d' => 'yyyy-mm-dd', 'Y.m.d' => 'yyyy.mm.dd',
    ] as $setting => $datepicker) {
        $formats[$setting] = ['setting' => $setting, 'datepicker' => $datepicker];
    }

    return $formats;
}

function date_from_mysql($date, $ignore_post_check = false)
{
    if ($date) {
        if (! $_POST || $ignore_post_check) {
            return DateTime::createFromFormat('Y-m-d', $date)->format(get_setting('date_format'));
        }

        return $date;
    }

    return '';
}

function date_to_mysql($date)
{
    $d = DateTime::createFromFormat(get_setting('date_format'), (string) $date);

    return $d ? $d->format('Y-m-d') : '';
}

function is_date($date): bool
{
    $format = get_setting('date_format');
    $d = DateTime::createFromFormat($format, (string) $date);

    return $d && $d->format($format) == $date;
}

function date_format_setting()
{
    return date_formats()[get_setting('date_format')]['setting'];
}

function date_format_datepicker()
{
    return date_formats()[get_setting('date_format')]['datepicker'];
}

// ---- pager_helper ---------------------------------------------------------------------------------------------------

/** pager($base_url, 'mdl_x'): the port passes the paginated query object itself. */
function pager(string $base_url, $model): string
{
    $pager = '<div class="model-pager btn-group btn-group-sm">';
    if ($model->previous_offset >= 0) {
        $pager .= '<a class="btn btn-default" href="'.$base_url.'/0" title="'.trans('first').'"><i class="fa fa-fast-backward no-margin"></i></a>';
        $pager .= '<a class="btn btn-default" href="'.$base_url.'/'.$model->previous_offset.'" title="'.trans('prev').'"><i class="fa fa-backward no-margin"></i></a>';
    } else {
        $pager .= '<a class="btn btn-default disabled" href="#" title="'.trans('first').'"><i class="fa fa-fast-backward no-margin"></i></a>';
        $pager .= '<a class="btn btn-default disabled" href="#" title="'.trans('prev').'"><i class="fa fa-backward no-margin"></i></a>';
    }
    if ($model->next_offset <= $model->last_offset) {
        $pager .= '<a class="btn btn-default" href="'.$base_url.'/'.$model->next_offset.'" title="'.trans('next').'"><i class="fa fa-forward no-margin"></i></a>';
        $pager .= '<a class="btn btn-default" href="'.$base_url.'/'.$model->last_offset.'" title="'.trans('last').'"><i class="fa fa-fast-forward no-margin"></i></a>';
    } else {
        $pager .= '<a class="btn btn-default disabled" href="#" title="'.trans('next').'"><i class="fa fa-forward no-margin"></i></a>';
        $pager .= '<a class="btn btn-default disabled" href="#" title="'.trans('last').'"><i class="fa fa-fast-forward no-margin"></i></a>';
    }

    return $pager.'</div>';
}

// ---- country_helper -------------------------------------------------------------------------------------------------

/** The country names are the original's (resources/ci/country-list, taken from the built original). */
function get_country_list(string $cldr)
{
    if (preg_match('/^[a-z]{2}(_[A-Z]{2})?$/', $cldr) === 1 && file_exists(resource_path("ci/country-list/{$cldr}/country.php"))) {
        return include resource_path("ci/country-list/{$cldr}/country.php");
    }

    return include resource_path('ci/country-list/en/country.php');
}

function get_country_name($cldr, $countrycode)
{
    $countries = get_country_list($cldr);

    return $countries[$countrycode] ?? $countrycode;
}

// ---- security_helper ------------------------------------------------------------------------------------------------

/**
 * verify_csrf_token(): the field must be a non-empty string equal to the cookie. CodeIgniter's own CSRF check has already
 * removed the field from $_POST by then, so in the original this is false for every request (a delete never runs).
 */
function verify_csrf_token(): bool
{
    if (ip_env('CSRF_PROTECTION', 'true') !== 'true') {
        return true;
    }
    $submitted = $_POST['_ip_csrf'] ?? null;
    $expected = $_COOKIE['ip_csrf_cookie'] ?? null;
    if (! is_string($submitted) || empty($submitted) || ! is_string($expected) || empty($expected)) {
        return false;
    }

    return hash_equals($expected, $submitted);
}

// ---- CodeIgniter: url, html, language, form helpers -----------------------------------------------------------------

function anchor($uri = '', $title = '', $attributes = ''): string
{
    $title = (string) $title;
    $site_url = is_array($uri) ? site_url($uri) : (preg_match('#^(\w+:)?//#i', $uri) ? $uri : site_url($uri));
    if ($title === '') {
        $title = $site_url;
    }
    if ($attributes !== '') {
        $attributes = is_string($attributes) ? ' '.$attributes : $attributes;
    }

    return '<a href="'.$site_url.'"'.$attributes.'>'.$title.'</a>';
}

function html_escape($var, $double_encode = true)
{
    if (empty($var)) {
        return $var;
    }
    if (is_array($var)) {
        return array_map(fn ($v) => html_escape($v, $double_encode), $var);
    }

    return htmlspecialchars($var, ENT_QUOTES, 'UTF-8', $double_encode);
}

/** lang(): the language line, false (printed as nothing) when it is missing */
function lang($line)
{
    return Ci::get()->line((string) $line);
}

function _csrf_query(): string
{
    return rawurlencode('_ip_csrf').'='.rawurlencode(Ci::get()->csrfHash);
}

function ip_address(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';

    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function generate_secure_salt(): string
{
    return mb_substr(rtrim(strtr(base64_encode(random_bytes(16)), '+', '.'), '='), 0, 22);
}

/** get_safe_referer(): the referer when it points at this application, the default otherwise */
function get_safe_referer($referer = '', $default_url = '')
{
    $referer = empty($referer) ? ($_SERVER['HTTP_REFERER'] ?? '') : $referer;
    $fallback = empty($default_url) ? base_url() : $default_url;
    if (empty($referer) || preg_match('/[\x00-\x1F\x7F<>]/', $referer)) {
        return $fallback;
    }
    $base = parse_url(base_url());
    $ref = parse_url($referer);
    if ($base === false || $ref === false || empty($base['host']) || empty($ref['host'])
        || strtolower($base['host']) !== strtolower($ref['host'])
        || ($base['port'] ?? null) !== ($ref['port'] ?? null)
        || ($base['scheme'] ?? '') !== ($ref['scheme'] ?? '')) {
        return $fallback;
    }

    return $referer;
}

/** form_helper validation_errors() */
function validation_errors($prefix = '', $suffix = ''): string
{
    $validation = Ci::get()->validation;

    return $validation ? $validation->error_string($prefix, $suffix) : '';
}

function form_error($field = '', $prefix = '', $suffix = ''): string
{
    $validation = Ci::get()->validation;

    return $validation ? $validation->error($field, $prefix, $suffix) : '';
}

// ---- client_helper, user_helper --------------------------------------------------------------------------------------

/** ClientTitleEnum::VALUES (application/libraries/ClientTitleEnum.php) */
const CLIENT_TITLE_VALUES = ['mr', 'mrs', 'doctor', 'professor'];

const CLIENT_TITLE_CUSTOM = 'custom';

function format_client($client, $show_title = true): string
{
    if ($client && is_numeric($client)) {
        $client = \App\Models\Clients::make()->get_by_id($client);
    }
    if (empty($client->client_name)) {
        return '';
    }
    $title = '';
    if ($show_title && ! empty($client->client_title)) {
        $title = ucfirst(in_array($client->client_title, CLIENT_TITLE_VALUES, true) ? trans($client->client_title) : $client->client_title).' ';
    }

    return $title.$client->client_name.(empty($client->client_surname) ? '' : ' '.$client->client_surname);
}

function format_user($user): string
{
    if ($user && is_numeric($user)) {
        $user = \Illuminate\Support\Facades\DB::selectOne('SELECT SQL_CALC_FOUND_ROWS ip_users.* FROM `ip_users` WHERE `ip_users`.`user_id` = ? ORDER BY `ip_users`.`user_name`', [$user]);
    }
    if (empty($user->user_name)) {
        return '';
    }
    $company = empty($user->user_company) ? '' : ' - '.$user->user_company;
    $contact = empty($user->user_invoicing_contact) ? '' : ' - '.$user->user_invoicing_contact;

    return ucfirst($user->user_name).$company.$contact;
}

function format_gender($gender)
{
    if ($gender == 0) {
        return trans('gender_male');
    }
    if ($gender == 1) {
        return trans('gender_female');
    }

    return trans('gender_other');
}

// ---- orphan_helper --------------------------------------------------------------------------------------------------

function delete_orphans(): void
{
    foreach ([
        'DELETE FROM ip_invoices WHERE client_id NOT IN (SELECT client_id FROM ip_clients)',
        'DELETE FROM ip_quotes WHERE client_id NOT IN (SELECT client_id FROM ip_clients)',
        'DELETE FROM ip_invoice_amounts WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
        'DELETE FROM ip_quote_amounts WHERE quote_id NOT IN (SELECT quote_id FROM ip_quotes)',
        'DELETE FROM ip_payments WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
        'DELETE FROM ip_client_custom WHERE client_id NOT IN (SELECT client_id FROM ip_clients)',
        'DELETE FROM ip_invoice_custom WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
        'DELETE FROM ip_user_custom WHERE user_id NOT IN (SELECT user_id FROM ip_users)',
        'DELETE FROM ip_payment_custom WHERE payment_id NOT IN (SELECT payment_id FROM ip_payments)',
        'DELETE FROM ip_quote_custom WHERE quote_id NOT IN (SELECT quote_id FROM ip_quotes)',
        'DELETE FROM ip_invoice_items WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
        'DELETE FROM ip_invoice_item_amounts WHERE item_id NOT IN (SELECT item_id FROM ip_invoice_items)',
        'DELETE FROM ip_quote_items WHERE quote_id NOT IN (SELECT quote_id FROM ip_quotes)',
        'DELETE FROM ip_quote_item_amounts WHERE item_id NOT IN (SELECT item_id FROM ip_quote_items)',
        'DELETE FROM ip_client_notes WHERE client_id NOT IN (SELECT client_id FROM ip_clients)',
        'DELETE FROM ip_quote_tax_rates WHERE quote_id NOT IN (SELECT quote_id FROM ip_quotes)',
        'DELETE FROM ip_invoice_tax_rates WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
        'DELETE FROM ip_invoices_recurring WHERE invoice_id NOT IN (SELECT invoice_id FROM ip_invoices)',
    ] as $sql) {
        \Illuminate\Support\Facades\DB::statement($sql);
    }
}


// ---- CodeIgniter's url_helper auto_link() and safe_mailto() (pocketarc/codeigniter, MIT licence), unchanged -----------

function auto_link($str, $type = 'both', $popup = FALSE)
{
	// Find and replace any URLs.
	if ($type !== 'email' && preg_match_all('#(\w*://|www\.)[a-z0-9]+(-+[a-z0-9]+)*(\.[a-z0-9]+(-+[a-z0-9]+)*)+(/([^\s()<>;]+\w)?/?)?#i', $str, $matches, PREG_OFFSET_CAPTURE | PREG_SET_ORDER))
	{
		// Set our target HTML if using popup links.
		$target = ($popup) ? ' target="_blank" rel="noopener"' : '';

		// We process the links in reverse order (last -> first) so that
		// the returned string offsets from preg_match_all() are not
		// moved as we add more HTML.
		foreach (array_reverse($matches) as $match)
		{
			// $match[0] is the matched string/link
			// $match[1] is either a protocol prefix or 'www.'
			//
			// With PREG_OFFSET_CAPTURE, both of the above is an array,
			// where the actual value is held in [0] and its offset at the [1] index.
			$a = '<a href="'.(strpos($match[1][0], '/') ? '' : 'http://').$match[0][0].'"'.$target.'>'.$match[0][0].'</a>';
			$str = substr_replace($str, $a, $match[0][1], strlen($match[0][0]));
		}
	}

	// Find and replace any emails.
	if ($type !== 'url' && preg_match_all('#([\w\.\-\+]+@[a-z0-9\-]+\.[a-z0-9\-\.]+[^[:punct:]\s])#i', $str, $matches, PREG_OFFSET_CAPTURE))
	{
		foreach (array_reverse($matches[0]) as $match)
		{
			if (filter_var($match[0], FILTER_VALIDATE_EMAIL) !== FALSE)
			{
				$str = substr_replace($str, safe_mailto($match[0]), $match[1], strlen($match[0]));
			}
		}
	}

	return $str;
}

function safe_mailto($email, $title = '', $attributes = '')
{
	$title = (string) $title;

	if ($title === '')
	{
		$title = $email;
	}

	$x = str_split('<a href="mailto:', 1);

	for ($i = 0, $l = strlen($email); $i < $l; $i++)
	{
		$x[] = '|'.ord($email[$i]);
	}

	$x[] = '"';

	if ($attributes !== '')
	{
		if (is_array($attributes))
		{
			foreach ($attributes as $key => $val)
			{
				$x[] = ' '.$key.'="';
				for ($i = 0, $l = strlen($val); $i < $l; $i++)
				{
					$x[] = '|'.ord($val[$i]);
				}
				$x[] = '"';
			}
		}
		else
		{
			for ($i = 0, $l = strlen($attributes); $i < $l; $i++)
			{
				$x[] = $attributes[$i];
			}
		}
	}

	$x[] = '>';

	$temp = array();
	for ($i = 0, $l = strlen($title); $i < $l; $i++)
	{
		$ordinal = ord($title[$i]);

		if ($ordinal < 128)
		{
			$x[] = '|'.$ordinal;
		}
		else
		{
			if (count($temp) === 0)
			{
				$count = ($ordinal < 224) ? 2 : 3;
			}

			$temp[] = $ordinal;
			if (count($temp) === $count)
			{
				$number = ($count === 3)
						? (($temp[0] % 16) * 4096) + (($temp[1] % 64) * 64) + ($temp[2] % 64)
						: (($temp[0] % 32) * 64) + ($temp[1] % 64);
				$x[] = '|'.$number;
				$count = 1;
				$temp = array();
			}
		}
	}

	$x[] = '<'; $x[] = '/'; $x[] = 'a'; $x[] = '>';

	$x = array_reverse($x);

	$output = "<script type=\"text/javascript\">\n"
		."\t//<![CDATA[\n"
		."\tvar l=new Array();\n";

	for ($i = 0, $c = count($x); $i < $c; $i++)
	{
		$output .= "\tl[".$i."] = '".$x[$i]."';\n";
	}

	$output .= "\n\tfor (var i = l.length-1; i >= 0; i=i-1) {\n"
		."\t\tif (l[i].substring(0, 1) === '|') document.write(\"&#\"+unescape(l[i].substring(1))+\";\");\n"
		."\t\telse document.write(unescape(l[i]));\n"
		."\t}\n"
		."\t//]]>\n"
		.'</script>';

	return $output;
}

// ---- the rest of what the scoped views call -------------------------------------------------------------------------

/** $this->db->escape_str() of the original's mysqli driver */
function db_escape_str($str): string
{
    return substr(\Illuminate\Support\Facades\DB::getPdo()->quote((string) $str), 1, -1);
}

/** ClientTitleEnum::tryFrom(): an object for a known title, null otherwise */
function client_title_try_from($value): ?object
{
    return in_array($value, CLIENT_TITLE_VALUES, true) ? (object) ['value' => $value] : null;
}

/** _htmle(): nothing for a value == null, htmlentities() otherwise */
function htmle($output): string
{
    return $output == null ? '' : htmlentities($output, ENT_COMPAT);
}

/** Password_Encryption_Trait::decrypt_password(): every seeded password is empty; stored passwords are not in scope */
function decrypt_password(?string $password): string
{
    return $password ?? '';
}

/** trans_helper get_available_languages(): the language folders of the original (only english is shipped) */
function get_available_languages(): array
{
    $languages = array_map('basename', array_filter(glob(resource_path('ci/language/*')), 'is_dir'));
    sort($languages);

    return $languages;
}

/** custom_values_helper print_field(): the custom fields module is not in this port's scope (the seed defines none) */
function print_field(...$args): void
{
    throw new LogicException('custom fields are not part of this port');
}

// ---- custom_values_helper (the two formatters the client pages call) ------------------------------------------------

function format_date($txt)
{
    return $txt == null ? '' : date_from_mysql($txt);
}

function format_avs($txt)
{
    if (! $txt || ! preg_match('/(\d{3})(\d{4})(\d{4})(\d{2})/', $txt, $matches)) {
        return $txt;
    }

    return $matches[1].'.'.$matches[2].'.'.$matches[3].'.'.$matches[4];
}

/** json_error_helper json_errors(): the validation error of each POST field that has one */
function json_errors(): array
{
    $return = [];
    foreach (array_keys($_POST) as $key) {
        if (form_error($key)) {
            $return[$key] = form_error($key);
        }
    }

    return $return;
}

/**
 * e-invoice_helper get_einvoice_usage(): with e-invoicing off (the setting is not set in the seed) no e-invoice is
 * offered. The e-invoicing XML templates are not part of this port.
 */
function get_einvoice_usage($invoice, array $items, $full = true): object
{
    $einvoice = new stdClass;
    $einvoice->name = false;
    $einvoice->user = false;
    if (! get_setting('einvoicing')) {
        return $einvoice;
    }

    throw new LogicException('e-invoicing is not part of this port');
}

/** Mdl_uploads::$content_types: the extensions an attachment may have (the dropzone script lists them) */
const UPLOAD_EXTENSIONS = ['avif', 'gif', 'png', 'jpg', 'jpeg', 'svg', 'webp', 'txt', 'xml', 'pdf', 'mp3', 'oga', 'ogg', 'wav', 'weba',
    'doc', 'docx', 'odt', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp'];

/** security_helper escape_url_for_javascript() */
function escape_url_for_javascript($url)
{
    return json_encode(get_safe_referer($url, base_url()), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
}

<?php
// Router for PHP's built-in server: serve a file that exists under public/, send everything else to the front controller.
// The built-in server would answer 404 itself for a missing path with a dot (/blog/rss.xml) without this.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path !== '/' && is_file($_SERVER['DOCUMENT_ROOT'].$path)) {
    return false;
}
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = $_SERVER['DOCUMENT_ROOT'].'/index.php';
require $_SERVER['DOCUMENT_ROOT'].'/index.php';

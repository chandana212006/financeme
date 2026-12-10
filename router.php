<?php
/**
 * Router for PHP's built-in dev server:  php -S localhost:8000 router.php
 * Mirrors the .htaccess rules (private folders are never served).
 */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/(config|includes|database|storage)(/|$)#', $path) || preg_match('#^/uploads/.*\.php#i', $path)) {
    http_response_code(403);
    exit('Forbidden');
}
if ($path === '/' || $path === '') {
    require __DIR__ . '/index.php';
    return true;
}
return false; // let the built-in server handle the file

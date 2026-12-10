<?php
/**
 * financeme configuration.
 *
 * Values come from environment variables when set, otherwise the defaults below.
 * To override locally without editing this file, create config/config.local.php
 * that returns an array with any of these keys.
 */
$env = static fn(string $k, $default) => (getenv($k) !== false && getenv($k) !== '') ? getenv($k) : $default;

$config = [
    'app_name'   => 'financeme',
    // 'mysql' (default) or 'sqlite' (zero-setup local mode)
    'db_driver'  => $env('FM_DB_DRIVER', 'mysql'),
    'db_host'    => $env('FM_DB_HOST', '127.0.0.1'),
    'db_port'    => (int)$env('FM_DB_PORT', 3306),
    'db_name'    => $env('FM_DB_NAME', 'financeme'),
    'db_user'    => $env('FM_DB_USER', 'root'),
    'db_pass'    => $env('FM_DB_PASS', ''),
    'sqlite_path'=> $env('FM_SQLITE_PATH', __DIR__ . '/../storage/financeme.sqlite'),
    'upload_dir' => __DIR__ . '/../uploads/avatars',
    'upload_url' => 'uploads/avatars',
    'max_avatar_bytes' => 2 * 1024 * 1024,
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $config = array_merge($config, (array)require $local);
}
return $config;

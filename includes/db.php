<?php
/** PDO connection + automatic schema installation. All queries elsewhere use prepared statements. */

function fm_config(): array
{
    static $config = null;
    if ($config === null) {
        $config = require __DIR__ . '/../config/config.php';
    }
    return $config;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $c = fm_config();
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    if ($c['db_driver'] === 'sqlite') {
        $dir = dirname($c['sqlite_path']);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $pdo = new PDO('sqlite:' . $c['sqlite_path'], null, null, $options);
        $pdo->exec('PRAGMA foreign_keys = ON');
    } else {
        $dsn = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $c['db_host'], $c['db_port']);
        $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], $options);
        $name = preg_replace('/[^A-Za-z0-9_]/', '', $c['db_name']);
        try {
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        } catch (PDOException $e) {
            // user may lack CREATE privilege; the database must then already exist
        }
        $pdo->exec("USE `$name`");
    }
    fm_ensure_schema($pdo);
    return $pdo;
}

function fm_is_sqlite(): bool
{
    return fm_config()['db_driver'] === 'sqlite';
}

function fm_ensure_schema(PDO $pdo): void
{
    try {
        $pdo->query('SELECT 1 FROM recurring_payments LIMIT 1');
        return; // already installed
    } catch (PDOException $e) {
        // fall through and install
    }
    $file = fm_is_sqlite() ? 'schema.sqlite.sql' : 'schema.sql';
    $sql = file_get_contents(__DIR__ . '/../database/' . $file);
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);
    foreach (preg_split('/;\s*(\r?\n|$)/', $sql) as $stmt) {
        $stmt = trim($stmt);
        if ($stmt === '' || stripos($stmt, 'CREATE DATABASE') === 0 || stripos($stmt, 'USE ') === 0) {
            continue;
        }
        $pdo->exec($stmt);
    }
}

/** Run a prepared statement and return it. */
function q(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

function fm_now(): string
{
    return date('Y-m-d H:i:s');
}

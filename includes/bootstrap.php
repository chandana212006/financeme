<?php
/** Loaded by every entry point: config, DB, session, auth + response helpers. */
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/catalog.php';
require_once __DIR__ . '/validator.php';

date_default_timezone_set(getenv('FM_TIMEZONE') ?: 'Asia/Kolkata');

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_name('fm_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');

/* ---------- auth ---------- */

function current_user_id(): ?int
{
    return isset($_SESSION['uid']) ? (int)$_SESSION['uid'] : null;
}

function current_user(): ?array
{
    $id = current_user_id();
    if (!$id) {
        return null;
    }
    $u = q('SELECT * FROM users WHERE id = ?', [$id])->fetch();
    return $u ?: null;
}

function login_user(int $id): void
{
    session_regenerate_id(true);
    $_SESSION['uid'] = $id;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function logout_user(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'] ?? '', $p['secure'], $p['httponly']);
    }
    session_destroy();
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

/* ---------- JSON API helpers ---------- */

function json_out($data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

function json_error(string $message, int $status = 400, array $fields = []): never
{
    json_out(['ok' => false, 'error' => $message, 'fields' => (object)$fields], $status);
}

function request_body(): array
{
    static $body = null;
    if ($body !== null) {
        return $body;
    }
    $ct = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($ct, 'application/json') !== false) {
        $decoded = json_decode(file_get_contents('php://input') ?: '[]', true);
        $body = is_array($decoded) ? $decoded : [];
    } else {
        $body = $_POST;
    }
    return $body;
}

/** API guard: must be signed in, and state-changing requests must carry the CSRF token. */
function api_guard(bool $requireAuth = true): ?int
{
    set_exception_handler(static function (Throwable $e) {
        error_log('[financeme] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        json_error('Something went wrong on our side. Please try again.', 500);
    });

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method !== 'GET') {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($sent) || !hash_equals(csrf_token(), $sent)) {
            json_error('Your session expired. Please refresh the page.', 419);
        }
    }
    if ($requireAuth) {
        $uid = current_user_id();
        if (!$uid) {
            json_error('Please sign in to continue.', 401);
        }
        return $uid;
    }
    return current_user_id();
}

/** Versioned asset URL so browsers pick up changes immediately. */
function asset(string $path): string
{
    $file = __DIR__ . '/../' . $path;
    return htmlspecialchars($path . '?v=' . (is_file($file) ? filemtime($file) : '1'), ENT_QUOTES);
}

function money(float|string|null $v): float
{
    return round((float)$v, 2);
}

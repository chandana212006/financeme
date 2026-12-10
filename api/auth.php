<?php
/** POST ?action=login|register|demo|logout */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/seed.php';

api_guard(false);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed.', 405);
}
$action = $_GET['action'] ?? '';
$body = request_body();

// Basic brute-force throttle per session.
function throttle_check(): void
{
    $now = time();
    $_SESSION['auth_fail'] = array_values(array_filter($_SESSION['auth_fail'] ?? [], static fn($t) => $t > $now - 600));
    if (count($_SESSION['auth_fail']) >= 8) {
        json_error('Too many attempts. Please wait a few minutes and try again.', 429);
    }
}

switch ($action) {
    case 'login': {
        throttle_check();
        $v = (new Validator($body))->email('email')->string('password', 'Password', 1, 200);
        $d = $v->valid();
        $u = q('SELECT id, password_hash FROM users WHERE email = ? AND is_demo_account = 0', [$d['email']])->fetch();
        if (!$u || !password_verify($d['password'], $u['password_hash'])) {
            $_SESSION['auth_fail'][] = time();
            json_error('That email and password combination is incorrect.', 401, ['password' => 'Incorrect email or password.']);
        }
        login_user((int)$u['id']);
        json_out(['ok' => true, 'redirect' => 'app.php']);
    }

    case 'register': {
        $v = (new Validator($body))
            ->string('name', 'Full name', 2, 80)
            ->email('email')
            ->string('password', 'Password', 8, 200)
            ->string('university', 'University', 2, 120, false);
        $pw = (string)($body['password'] ?? '');
        $v->custom('password', (bool)preg_match('/[A-Za-z]/', $pw) && (bool)preg_match('/\d/', $pw), 'Use at least one letter and one number.');
        $d = $v->valid();
        if (q('SELECT 1 FROM users WHERE email = ?', [$d['email']])->fetchColumn()) {
            json_error('An account with this email already exists.', 422, ['email' => 'This email is already registered.']);
        }
        $withSample = !empty($body['sample']);
        $prefs = $withSample ? json_encode(['demoOpening' => true]) : null;
        q('INSERT INTO users (name, email, password_hash, university, monthly_allowance, opening_balance, currency, preferences, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
            $d['name'], $d['email'], password_hash($pw, PASSWORD_DEFAULT), $d['university'],
            $withSample ? 15000 : 0, $withSample ? 45000 : 0, 'INR', $prefs, fm_now(),
        ]);
        $id = (int)db()->lastInsertId();
        if ($withSample) {
            fm_seed_demo_data($id);
        }
        login_user($id);
        json_out(['ok' => true, 'redirect' => 'app.php']);
    }

    case 'demo': {
        // Clean up demo sandboxes older than 2 days.
        q('DELETE FROM users WHERE is_demo_account = 1 AND created_at < ?', [date('Y-m-d H:i:s', strtotime('-2 days'))]);
        $email = 'demo-' . bin2hex(random_bytes(6)) . '@demo.financeme.local';
        q('INSERT INTO users (name, email, password_hash, university, course, department, academic_year, monthly_allowance, opening_balance, currency, preferences, is_demo_account, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)', [
            'Alex Sharma', $email, password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT), 'Delhi University',
            'B.Tech Computer Science', 'Computer Science & Engineering', '3rd Year', 15000, 45000, 'INR',
            json_encode(['demoOpening' => true]), fm_now(),
        ]);
        $id = (int)db()->lastInsertId();
        fm_seed_demo_data($id);
        login_user($id);
        json_out(['ok' => true, 'redirect' => 'app.php']);
    }

    case 'logout': {
        $u = current_user();
        if ($u && $u['is_demo_account']) {
            q('DELETE FROM users WHERE id = ?', [$u['id']]); // demo sandbox is disposable
        }
        logout_user();
        json_out(['ok' => true, 'redirect' => 'login.php']);
    }
}
json_error('Unknown action.', 404);

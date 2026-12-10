<?php
/**
 * POST ?action=update          profile fields
 * POST ?action=avatar          multipart upload (field "avatar")
 * POST ?action=remove_avatar
 * POST ?action=preferences     theme / alerts / reminders / currency
 * POST ?action=password        change password
 * POST ?action=load_demo       add sample data
 * POST ?action=clear_demo      remove all sample data
 * POST ?action=delete_account
 */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';
require_once __DIR__ . '/../includes/seed.php';

$uid = api_guard();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed.', 405);
}
$user = current_user();
$body = request_body();
$cfg = fm_config();

function remove_avatar_file(?string $path): void
{
    if (!$path) {
        return;
    }
    $file = fm_config()['upload_dir'] . '/' . basename($path);
    if (is_file($file)) {
        @unlink($file);
    }
}

switch ($_GET['action'] ?? '') {
    case 'update': {
        $d = (new Validator($body))
            ->string('name', 'Full name', 2, 80)
            ->string('university', 'University / College', 2, 120, false)
            ->string('course', 'Course', 2, 120, false)
            ->string('department', 'Department', 2, 120, false)
            ->in('academicYear', 'academic year', FM_ACADEMIC_YEARS, false)
            ->amount('monthlyAllowance', 'Monthly allowance', 0, 10000000, false)
            ->amount('openingBalance', 'Opening balance', 0, 100000000, false)
            ->in('currency', 'currency', array_keys(FM_CURRENCIES))
            ->valid();
        $prefs = fm_user_prefs($user);
        if (abs((float)$d['openingBalance'] - (float)$user['opening_balance']) > 0.001) {
            unset($prefs['demoOpening']); // student set it themselves — keep it when clearing samples
        }
        q('UPDATE users SET name = ?, university = ?, course = ?, department = ?, academic_year = ?, monthly_allowance = ?, opening_balance = ?, currency = ?, preferences = ? WHERE id = ?', [
            $d['name'], $d['university'], $d['course'], $d['department'], $d['academicYear'],
            $d['monthlyAllowance'], $d['openingBalance'], $d['currency'], json_encode($prefs), $uid,
        ]);
        json_out(['ok' => true]);
    }

    case 'avatar': {
        $f = $_FILES['avatar'] ?? null;
        if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            json_error('Please choose an image to upload.', 422, ['avatar' => 'No file received.']);
        }
        if ($f['size'] > $cfg['max_avatar_bytes']) {
            json_error('Image must be 2 MB or smaller.', 422, ['avatar' => 'File too large.']);
        }
        $info = @getimagesize($f['tmp_name']);
        $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'];
        if (!$info || !isset($types[$info[2]])) {
            json_error('Please upload a JPG, PNG, WEBP or GIF image.', 422, ['avatar' => 'Unsupported file type.']);
        }
        if (!is_dir($cfg['upload_dir'])) {
            mkdir($cfg['upload_dir'], 0775, true);
        }
        $name = 'u' . $uid . '_' . bin2hex(random_bytes(8)) . '.' . $types[$info[2]];
        if (!move_uploaded_file($f['tmp_name'], $cfg['upload_dir'] . '/' . $name)) {
            json_error('Could not save the image. Please try again.', 500);
        }
        remove_avatar_file($user['avatar_path']);
        q('UPDATE users SET avatar_path = ? WHERE id = ?', [$name, $uid]);
        json_out(['ok' => true, 'avatar' => $cfg['upload_url'] . '/' . $name]);
    }

    case 'remove_avatar': {
        remove_avatar_file($user['avatar_path']);
        q('UPDATE users SET avatar_path = NULL WHERE id = ?', [$uid]);
        json_out(['ok' => true]);
    }

    case 'preferences': {
        $d = (new Validator($body))
            ->in('theme', 'theme', ['light', 'dark', 'system'], false)
            ->in('currency', 'currency', array_keys(FM_CURRENCIES), false)
            ->valid();
        $prefs = fm_user_prefs($user);
        if ($d['theme']) {
            $prefs['theme'] = $d['theme'];
        }
        foreach (['budgetAlerts', 'compactSidebar'] as $k) {
            if (array_key_exists($k, $body)) {
                $prefs[$k] = (bool)$body[$k];
            }
        }
        if (array_key_exists('billReminderDays', $body)) {
            $days = (int)$body['billReminderDays'];
            $prefs['billReminderDays'] = max(1, min(14, $days));
        }
        q('UPDATE users SET preferences = ?' . ($d['currency'] ? ', currency = ?' : '') . ' WHERE id = ?',
            $d['currency'] ? [json_encode($prefs), $d['currency'], $uid] : [json_encode($prefs), $uid]);
        json_out(['ok' => true]);
    }

    case 'password': {
        if ($user['is_demo_account']) {
            json_error('The demo account has no password. Create a free account to set one.', 422);
        }
        $new = (string)($body['newPassword'] ?? '');
        $v = (new Validator($body))
            ->string('currentPassword', 'Current password', 1, 200)
            ->string('newPassword', 'New password', 8, 200)
            ->custom('newPassword', (bool)preg_match('/[A-Za-z]/', $new) && (bool)preg_match('/\d/', $new), 'Use at least one letter and one number.')
            ->custom('currentPassword', password_verify((string)($body['currentPassword'] ?? ''), $user['password_hash']), 'Current password is incorrect.');
        $v->valid();
        q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $uid]);
        json_out(['ok' => true]);
    }

    case 'load_demo': {
        $has = q('SELECT COUNT(*) FROM transactions WHERE user_id = ? AND is_demo = 1', [$uid])->fetchColumn();
        if ($has) {
            json_error('Sample data is already loaded.', 409);
        }
        // Budgets are unique per category: drop sample budgets that would collide with the student's own.
        fm_seed_demo_data($uid);
        $prefs = fm_user_prefs($user);
        if ((float)$user['opening_balance'] == 0.0) {
            $prefs['demoOpening'] = true;
            q('UPDATE users SET opening_balance = 45000, preferences = ? WHERE id = ?', [json_encode($prefs), $uid]);
        }
        if ((float)$user['monthly_allowance'] == 0.0) {
            q('UPDATE users SET monthly_allowance = 15000 WHERE id = ?', [$uid]);
        }
        json_out(['ok' => true]);
    }

    case 'clear_demo': {
        fm_clear_demo_data($uid);
        $prefs = fm_user_prefs($user);
        if (!empty($prefs['demoOpening'])) {
            unset($prefs['demoOpening']);
            q('UPDATE users SET opening_balance = 0, preferences = ? WHERE id = ?', [json_encode($prefs), $uid]);
        }
        json_out(['ok' => true]);
    }

    case 'delete_account': {
        if (!$user['is_demo_account']) {
            $ok = password_verify((string)($body['password'] ?? ''), $user['password_hash']);
            if (!$ok) {
                json_error('Password is incorrect.', 422, ['password' => 'Password is incorrect.']);
            }
        }
        remove_avatar_file($user['avatar_path']);
        q('DELETE FROM users WHERE id = ?', [$uid]); // cascades to all records
        logout_user();
        json_out(['ok' => true, 'redirect' => 'login.php']);
    }
}
json_error('Unknown action.', 404);

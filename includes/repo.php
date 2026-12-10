<?php
/** Read models: every query is scoped to the signed-in user's id. */

function fm_user_public(array $u): array
{
    $prefs = json_decode($u['preferences'] ?? '', true) ?: [];
    return [
        'id'               => (int)$u['id'],
        'name'             => $u['name'],
        'email'            => $u['email'],
        'university'       => $u['university'],
        'course'           => $u['course'],
        'department'       => $u['department'],
        'academicYear'     => $u['academic_year'],
        'monthlyAllowance' => money($u['monthly_allowance']),
        'openingBalance'   => money($u['opening_balance']),
        'currency'         => $u['currency'],
        'avatar'           => $u['avatar_path'] ? fm_config()['upload_url'] . '/' . basename($u['avatar_path']) : null,
        'isDemoAccount'    => (bool)$u['is_demo_account'],
        'createdAt'        => $u['created_at'],
        'preferences'      => array_merge(['theme' => 'system', 'budgetAlerts' => true, 'billReminderDays' => 3, 'compactSidebar' => false], array_intersect_key($prefs, array_flip(['theme', 'budgetAlerts', 'billReminderDays', 'compactSidebar']))),
    ];
}

function fm_user_prefs(array $u): array
{
    return json_decode($u['preferences'] ?? '', true) ?: [];
}

function fm_transactions(int $uid): array
{
    $rows = q('SELECT id, name, amount, type, category, txn_date, payment_method, description, is_demo, created_at
               FROM transactions WHERE user_id = ? ORDER BY txn_date DESC, id DESC', [$uid])->fetchAll();
    return array_map(static fn($r) => [
        'id' => (int)$r['id'], 'name' => $r['name'], 'amount' => money($r['amount']), 'type' => $r['type'],
        'category' => $r['category'], 'date' => $r['txn_date'], 'method' => $r['payment_method'],
        'description' => $r['description'], 'isDemo' => (bool)$r['is_demo'], 'createdAt' => $r['created_at'],
    ], $rows);
}

function fm_budgets(int $uid): array
{
    $rows = q('SELECT id, category, amount, is_demo FROM budgets WHERE user_id = ? ORDER BY amount DESC', [$uid])->fetchAll();
    return array_map(static fn($r) => [
        'id' => (int)$r['id'], 'category' => $r['category'], 'amount' => money($r['amount']), 'isDemo' => (bool)$r['is_demo'],
    ], $rows);
}

function fm_goals(int $uid): array
{
    $goals = q('SELECT id, name, icon, target_amount, deadline, completed_at, is_demo, created_at FROM savings_goals WHERE user_id = ? ORDER BY created_at ASC, id ASC', [$uid])->fetchAll();
    $contribs = q('SELECT id, goal_id, amount, note, contributed_on, is_demo FROM savings_contributions WHERE user_id = ? ORDER BY contributed_on DESC, id DESC', [$uid])->fetchAll();
    $byGoal = [];
    foreach ($contribs as $c) {
        $byGoal[(int)$c['goal_id']][] = [
            'id' => (int)$c['id'], 'amount' => money($c['amount']), 'note' => $c['note'], 'date' => $c['contributed_on'], 'isDemo' => (bool)$c['is_demo'],
        ];
    }
    return array_map(static function ($g) use ($byGoal) {
        $list = $byGoal[(int)$g['id']] ?? [];
        return [
            'id' => (int)$g['id'], 'name' => $g['name'], 'icon' => $g['icon'], 'target' => money($g['target_amount']),
            'deadline' => $g['deadline'], 'completedAt' => $g['completed_at'], 'isDemo' => (bool)$g['is_demo'],
            'createdAt' => $g['created_at'],
            'saved' => money(array_sum(array_column($list, 'amount'))),
            'contributions' => $list,
        ];
    }, $goals);
}

function fm_recurring(int $uid): array
{
    $rows = q('SELECT id, name, amount, category, frequency, next_due, payment_method, last_paid_on, is_demo FROM recurring_payments WHERE user_id = ? ORDER BY next_due ASC', [$uid])->fetchAll();
    return array_map(static fn($r) => [
        'id' => (int)$r['id'], 'name' => $r['name'], 'amount' => money($r['amount']), 'category' => $r['category'],
        'frequency' => $r['frequency'], 'nextDue' => $r['next_due'], 'method' => $r['payment_method'],
        'lastPaidOn' => $r['last_paid_on'], 'isDemo' => (bool)$r['is_demo'],
    ], $rows);
}

/** Recompute completed_at for a goal after its contributions change. */
function fm_refresh_goal_completion(int $goalId, int $uid): ?string
{
    $g = q('SELECT target_amount, completed_at FROM savings_goals WHERE id = ? AND user_id = ?', [$goalId, $uid])->fetch();
    if (!$g) {
        return null;
    }
    $saved = (float)q('SELECT COALESCE(SUM(amount),0) FROM savings_contributions WHERE goal_id = ? AND user_id = ?', [$goalId, $uid])->fetchColumn();
    $done = $saved + 0.001 >= (float)$g['target_amount'];
    if ($done && !$g['completed_at']) {
        q('UPDATE savings_goals SET completed_at = ? WHERE id = ? AND user_id = ?', [fm_now(), $goalId, $uid]);
        return 'completed';
    }
    if (!$done && $g['completed_at']) {
        q('UPDATE savings_goals SET completed_at = NULL WHERE id = ? AND user_id = ?', [$goalId, $uid]);
        return 'reopened';
    }
    return null;
}

function fm_id_param(): int
{
    $id = $_GET['id'] ?? (request_body()['id'] ?? null);
    if (!is_numeric($id) || (int)$id <= 0) {
        json_error('Missing or invalid id.', 400);
    }
    return (int)$id;
}

/** 404 unless the row exists AND belongs to the user — prevents cross-account access. */
function fm_owned(string $table, int $id, int $uid): array
{
    $allowed = ['transactions', 'budgets', 'savings_goals', 'savings_contributions', 'recurring_payments'];
    if (!in_array($table, $allowed, true)) {
        throw new InvalidArgumentException('bad table');
    }
    $row = q("SELECT * FROM $table WHERE id = ? AND user_id = ?", [$id, $uid])->fetch();
    if (!$row) {
        json_error('That record was not found.', 404);
    }
    return $row;
}

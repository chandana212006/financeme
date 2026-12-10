<?php
/**
 * POST                      create goal
 * PUT    ?id=               update goal
 * DELETE ?id=               delete goal (and its contributions)
 * POST   ?action=contribute&id=      add (or withdraw, negative) money
 * DELETE ?action=contribution&id=    remove a single contribution (id = contribution id)
 */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';

$uid = api_guard();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

if ($action === 'contribute' && $method === 'POST') {
    $goalId = fm_id_param();
    $goal = fm_owned('savings_goals', $goalId, $uid);
    $body = request_body();
    $withdraw = !empty($body['withdraw']);
    $d = (new Validator($body))
        ->amount('amount', 'Amount', 0.01, 10000000)
        ->date('date', 'Date')
        ->string('note', 'Note', 0, 160, false)
        ->valid();
    $saved = (float)q('SELECT COALESCE(SUM(amount),0) FROM savings_contributions WHERE goal_id = ? AND user_id = ?', [$goalId, $uid])->fetchColumn();
    if ($withdraw && $d['amount'] > $saved + 0.001) {
        json_error('You can’t withdraw more than you have saved.', 422, ['amount' => 'Only ' . number_format($saved, 2) . ' is saved in this goal.']);
    }
    $amount = $withdraw ? -$d['amount'] : $d['amount'];
    q('INSERT INTO savings_contributions (goal_id, user_id, amount, note, contributed_on, is_demo, created_at) VALUES (?,?,?,?,?,0,?)',
        [$goalId, $uid, $amount, $d['note'], $d['date'], fm_now()]);
    $state = fm_refresh_goal_completion($goalId, $uid);
    json_out(['ok' => true, 'goalState' => $state, 'goalName' => $goal['name']]);
}

if ($action === 'contribution' && $method === 'DELETE') {
    $cid = fm_id_param();
    $c = fm_owned('savings_contributions', $cid, $uid);
    q('DELETE FROM savings_contributions WHERE id = ? AND user_id = ?', [$cid, $uid]);
    fm_refresh_goal_completion((int)$c['goal_id'], $uid);
    json_out(['ok' => true]);
}

if ($method === 'POST' || $method === 'PUT') {
    $d = (new Validator(request_body()))
        ->string('name', 'Goal name', 2, 80)
        ->amount('target', 'Target amount', 1, 100000000)
        ->date('deadline', 'Target date', false)
        ->in('icon', 'icon', FM_GOAL_ICONS, false)
        ->valid();
    $icon = $d['icon'] ?? 'target';

    if ($method === 'PUT') {
        $id = fm_id_param();
        fm_owned('savings_goals', $id, $uid);
        q('UPDATE savings_goals SET name = ?, target_amount = ?, deadline = ?, icon = ? WHERE id = ? AND user_id = ?',
            [$d['name'], $d['target'], $d['deadline'], $icon, $id, $uid]);
        $state = fm_refresh_goal_completion($id, $uid);
        json_out(['ok' => true, 'goalState' => $state]);
    }
    $initial = request_body()['initial'] ?? null;
    $iv = (new Validator(['initial' => $initial]))->amount('initial', 'Starting amount', 0, 100000000, false);
    $iv->valid();
    $start = (float)$iv->get('initial');

    $pdo = db();
    $pdo->beginTransaction();
    q('INSERT INTO savings_goals (user_id, name, icon, target_amount, deadline, is_demo, created_at) VALUES (?,?,?,?,?,0,?)',
        [$uid, $d['name'], $icon, $d['target'], $d['deadline'], fm_now()]);
    $id = (int)$pdo->lastInsertId();
    if ($start > 0) {
        q('INSERT INTO savings_contributions (goal_id, user_id, amount, note, contributed_on, is_demo, created_at) VALUES (?,?,?,?,?,0,?)',
            [$id, $uid, $start, 'Starting amount', date('Y-m-d'), fm_now()]);
    }
    $pdo->commit();
    $state = fm_refresh_goal_completion($id, $uid);
    json_out(['ok' => true, 'id' => $id, 'goalState' => $state], 201);
}

if ($method === 'DELETE') {
    $id = fm_id_param();
    fm_owned('savings_goals', $id, $uid);
    q('DELETE FROM savings_contributions WHERE goal_id = ? AND user_id = ?', [$id, $uid]);
    q('DELETE FROM savings_goals WHERE id = ? AND user_id = ?', [$id, $uid]);
    json_out(['ok' => true]);
}

json_error('Method not allowed.', 405);

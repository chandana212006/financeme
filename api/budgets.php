<?php
/** POST create · PUT ?id= update · DELETE ?id= delete. One budget per expense category (monthly limit). */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';

$uid = api_guard();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST' || $method === 'PUT') {
    $d = (new Validator(request_body()))
        ->in('category', 'category', array_keys(FM_EXPENSE_CATEGORIES))
        ->amount('amount', 'Monthly limit', 1, 10000000)
        ->valid();

    $id = $method === 'PUT' ? fm_id_param() : 0;
    if ($id) {
        fm_owned('budgets', $id, $uid);
    }
    $dup = q('SELECT id FROM budgets WHERE user_id = ? AND category = ? AND id <> ?', [$uid, $d['category'], $id])->fetchColumn();
    if ($dup) {
        json_error('You already have a budget for this category.', 422, ['category' => 'This category already has a budget. Edit that budget instead.']);
    }
    if ($id) {
        q('UPDATE budgets SET category = ?, amount = ? WHERE id = ? AND user_id = ?', [$d['category'], $d['amount'], $id, $uid]);
        json_out(['ok' => true]);
    }
    q('INSERT INTO budgets (user_id, category, amount, is_demo, created_at) VALUES (?,?,?,0,?)', [$uid, $d['category'], $d['amount'], fm_now()]);
    json_out(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
}

if ($method === 'DELETE') {
    $id = fm_id_param();
    fm_owned('budgets', $id, $uid);
    q('DELETE FROM budgets WHERE id = ? AND user_id = ?', [$id, $uid]);
    json_out(['ok' => true]);
}

json_error('Method not allowed.', 405);

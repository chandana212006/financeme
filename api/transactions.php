<?php
/**
 * POST            create
 * PUT    ?id=    update
 * DELETE ?id=    delete
 * GET    ?export=csv[&type=&category=&from=&to=&q=]   download CSV
 */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';

$uid = api_guard();
$method = $_SERVER['REQUEST_METHOD'];

function validate_txn(array $body): array
{
    $type = $body['type'] ?? '';
    $cats = $type === 'income' ? array_keys(FM_INCOME_CATEGORIES) : array_keys(FM_EXPENSE_CATEGORIES);
    return (new Validator($body))
        ->string('name', 'Transaction name', 2, 120)
        ->amount('amount', 'Amount', 0.01, 10000000)
        ->in('type', 'type', ['income', 'expense'])
        ->in('category', 'category', $cats)
        ->date('date', 'Date')
        ->in('method', 'payment method', FM_PAYMENT_METHODS)
        ->string('description', 'Description', 0, 500, false)
        ->valid();
}

if ($method === 'GET' && ($_GET['export'] ?? '') === 'csv') {
    $sql = 'SELECT txn_date, name, type, category, amount, payment_method, description, is_demo FROM transactions WHERE user_id = ?';
    $params = [$uid];
    if (in_array($_GET['type'] ?? '', ['income', 'expense'], true)) {
        $sql .= ' AND type = ?';
        $params[] = $_GET['type'];
    }
    $allCats = array_merge(array_keys(FM_EXPENSE_CATEGORIES), array_keys(FM_INCOME_CATEGORIES));
    if (in_array($_GET['category'] ?? '', $allCats, true)) {
        $sql .= ' AND category = ?';
        $params[] = $_GET['category'];
    }
    foreach (['from' => '>=', 'to' => '<='] as $k => $op) {
        $val = $_GET[$k] ?? '';
        if (is_string($val) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $val)) {
            $sql .= " AND txn_date $op ?";
            $params[] = $val;
        }
    }
    $search = trim((string)($_GET['q'] ?? ''));
    if ($search !== '') {
        $sql .= ' AND (LOWER(name) LIKE ? OR LOWER(COALESCE(description, \'\')) LIKE ?)';
        $like = '%' . mb_strtolower(addcslashes($search, '%_')) . '%';
        array_push($params, $like, $like);
    }
    $sql .= ' ORDER BY txn_date DESC, id DESC';
    $rows = q($sql, $params)->fetchAll();

    $labels = array_map(static fn($c) => $c['label'], FM_EXPENSE_CATEGORIES + FM_INCOME_CATEGORIES);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="financeme-transactions-' . date('Y-m-d') . '.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows ₹ correctly
    fputcsv($out, ['Date', 'Name', 'Type', 'Category', 'Amount', 'Payment Method', 'Description', 'Sample data']);
    foreach ($rows as $r) {
        // Neutralise spreadsheet formula injection.
        $safe = static fn($s) => preg_match('/^[=+\-@\t\r]/', (string)$s) ? "'" . $s : $s;
        fputcsv($out, [
            $r['txn_date'], $safe($r['name']), ucfirst($r['type']), $labels[$r['category']] ?? $r['category'],
            number_format((float)$r['amount'], 2, '.', ''), $r['payment_method'], $safe($r['description'] ?? ''),
            $r['is_demo'] ? 'yes' : 'no',
        ]);
    }
    fclose($out);
    exit;
}

if ($method === 'POST') {
    $d = validate_txn(request_body());
    q('INSERT INTO transactions (user_id, name, amount, type, category, txn_date, payment_method, description, is_demo, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,0,?,?)', [$uid, $d['name'], $d['amount'], $d['type'], $d['category'], $d['date'], $d['method'], $d['description'], fm_now(), fm_now()]);
    json_out(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
}

if ($method === 'PUT') {
    $id = fm_id_param();
    fm_owned('transactions', $id, $uid);
    $d = validate_txn(request_body());
    q('UPDATE transactions SET name = ?, amount = ?, type = ?, category = ?, txn_date = ?, payment_method = ?, description = ?, updated_at = ?
       WHERE id = ? AND user_id = ?', [$d['name'], $d['amount'], $d['type'], $d['category'], $d['date'], $d['method'], $d['description'], fm_now(), $id, $uid]);
    json_out(['ok' => true]);
}

if ($method === 'DELETE') {
    $id = fm_id_param();
    $row = fm_owned('transactions', $id, $uid);
    q('DELETE FROM transactions WHERE id = ? AND user_id = ?', [$id, $uid]);
    // Returned so the client can offer "Undo".
    json_out(['ok' => true, 'deleted' => [
        'name' => $row['name'], 'amount' => money($row['amount']), 'type' => $row['type'], 'category' => $row['category'],
        'date' => $row['txn_date'], 'method' => $row['payment_method'], 'description' => $row['description'],
    ]]);
}

json_error('Method not allowed.', 405);

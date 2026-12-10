<?php
/**
 * POST                 create recurring payment
 * PUT    ?id=          update
 * DELETE ?id=          delete
 * POST   ?action=pay&id=   mark this cycle as paid: logs an expense transaction and advances next_due
 */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';

$uid = api_guard();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

function advance_due(string $date, string $freq): string
{
    $d = new DateTimeImmutable($date);
    $day = (int)$d->format('j');
    $step = ['weekly' => null, 'monthly' => 1, 'quarterly' => 3, 'semester' => 6, 'yearly' => 12][$freq] ?? 1;
    if ($step === null) {
        return $d->modify('+7 days')->format('Y-m-d');
    }
    // Keep the same day-of-month, clamped (31 Jan -> 28/29 Feb), without PHP's overflow behaviour.
    $first = $d->modify('first day of this month')->modify("+$step months");
    return $first->setDate((int)$first->format('Y'), (int)$first->format('m'), min($day, (int)$first->format('t')))->format('Y-m-d');
}

if ($action === 'pay' && $method === 'POST') {
    $id = fm_id_param();
    $r = fm_owned('recurring_payments', $id, $uid);
    $d = (new Validator(request_body()))->date('date', 'Payment date', false)->valid();
    $paidOn = $d['date'] ?? date('Y-m-d');

    $pdo = db();
    $pdo->beginTransaction();
    q('INSERT INTO transactions (user_id, name, amount, type, category, txn_date, payment_method, description, is_demo, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,0,?,?)', [$uid, $r['name'], $r['amount'], 'expense', $r['category'], $paidOn, $r['payment_method'], 'Recurring payment', fm_now(), fm_now()]);
    $next = advance_due($r['next_due'], $r['frequency']);
    q('UPDATE recurring_payments SET next_due = ?, last_paid_on = ? WHERE id = ? AND user_id = ?', [$next, $paidOn, $id, $uid]);
    $pdo->commit();
    json_out(['ok' => true, 'nextDue' => $next]);
}

if ($method === 'POST' || $method === 'PUT') {
    $d = (new Validator(request_body()))
        ->string('name', 'Name', 2, 80)
        ->amount('amount', 'Amount', 0.01, 10000000)
        ->in('category', 'category', array_keys(FM_EXPENSE_CATEGORIES))
        ->in('frequency', 'frequency', FM_FREQUENCIES)
        ->date('nextDue', 'Next due date')
        ->in('method', 'payment method', FM_PAYMENT_METHODS)
        ->valid();
    if ($method === 'PUT') {
        $id = fm_id_param();
        fm_owned('recurring_payments', $id, $uid);
        q('UPDATE recurring_payments SET name = ?, amount = ?, category = ?, frequency = ?, next_due = ?, payment_method = ? WHERE id = ? AND user_id = ?',
            [$d['name'], $d['amount'], $d['category'], $d['frequency'], $d['nextDue'], $d['method'], $id, $uid]);
        json_out(['ok' => true]);
    }
    q('INSERT INTO recurring_payments (user_id, name, amount, category, frequency, next_due, payment_method, is_demo, created_at) VALUES (?,?,?,?,?,?,?,0,?)',
        [$uid, $d['name'], $d['amount'], $d['category'], $d['frequency'], $d['nextDue'], $d['method'], fm_now()]);
    json_out(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
}

if ($method === 'DELETE') {
    $id = fm_id_param();
    fm_owned('recurring_payments', $id, $uid);
    q('DELETE FROM recurring_payments WHERE id = ? AND user_id = ?', [$id, $uid]);
    json_out(['ok' => true]);
}

json_error('Method not allowed.', 405);

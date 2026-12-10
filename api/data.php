<?php
/** GET — everything the signed-in student's dashboard needs, in one payload. */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/repo.php';

$uid = api_guard();
$user = current_user();
if (!$user) {
    logout_user();
    json_error('Please sign in to continue.', 401);
}

$hasDemo = (bool)q('SELECT (SELECT COUNT(*) FROM transactions WHERE user_id = ? AND is_demo = 1)
                 + (SELECT COUNT(*) FROM budgets WHERE user_id = ? AND is_demo = 1)
                 + (SELECT COUNT(*) FROM savings_goals WHERE user_id = ? AND is_demo = 1)
                 + (SELECT COUNT(*) FROM recurring_payments WHERE user_id = ? AND is_demo = 1)', [$uid, $uid, $uid, $uid])->fetchColumn();

json_out([
    'ok'           => true,
    'today'        => date('Y-m-d'),
    'user'         => fm_user_public($user),
    'catalog'      => fm_catalog(),
    'transactions' => fm_transactions($uid),
    'budgets'      => fm_budgets($uid),
    'goals'        => fm_goals($uid),
    'recurring'    => fm_recurring($uid),
    'hasDemo'      => $hasDemo,
]);

<?php
/**
 * Sample student data generator. Everything it writes is flagged is_demo = 1 so the
 * UI can label it and the student can remove it in one click.
 * Dates are generated relative to today so the dashboard always looks current.
 */

function fm_seed_demo_data(int $userId): void
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        mt_srand($userId * 7919 + (int)date('Ym'));
        $today = new DateTimeImmutable('today');
        $start = $today->modify('first day of this month')->modify('-5 months');

        $txn = $pdo->prepare('INSERT INTO transactions (user_id, name, amount, type, category, txn_date, payment_method, description, is_demo, created_at, updated_at)
                              VALUES (?,?,?,?,?,?,?,?,1,?,?)');
        $add = static function (string $name, float $amount, string $type, string $cat, DateTimeImmutable $d, string $method, ?string $desc = null) use ($txn, $userId, $today) {
            if ($d > $today) {
                return;
            }
            $ts = $d->format('Y-m-d') . ' ' . sprintf('%02d:%02d:00', mt_rand(8, 22), mt_rand(0, 59));
            $txn->execute([$userId, $name, round($amount, 2), $type, $cat, $d->format('Y-m-d'), $method, $desc, $ts, $ts]);
        };
        $pick = static fn(array $a) => $a[mt_rand(0, count($a) - 1)];
        $r = static fn(int $min, int $max, int $step = 10) => (float)(intdiv(mt_rand($min, $max), $step) * $step);

        $clients = ['a café in Hauz Khas', 'a college startup', 'the TEDx club', 'a local bakery', 'a fitness coach'];
        $canteen = ['College canteen — lunch', 'Canteen — chai & samosa', 'Mess — extra dinner', 'Canteen — breakfast', 'Juice corner'];
        $treats  = ['Zomato — biryani', 'Swiggy — pizza night', 'Café with friends', 'Domino\'s — group order', 'Momos stall'];
        $grocery = ['DMart — groceries', 'BigBasket — monthly essentials', 'Blinkit — snacks & fruit'];
        $rides   = ['Metro card recharge', 'Auto to campus', 'Shared auto', 'Bus pass top-up', 'Rapido bike ride'];
        $books   = ['Books — Data Structures (2nd hand)', 'Stationery & notebooks', 'Printouts & spiral binding', 'Lab manual', 'Engineering drawing kit'];
        $shop    = ['Myntra — t-shirts', 'Amazon — earphones', 'Decathlon — sports shoes', 'Flipkart — backpack', 'H&M — hoodie'];
        $fun     = ['Movie — PVR', 'Bowling with roommates', 'Stand-up comedy show', 'Gaming café', 'Weekend trip — Lonavala'];

        for ($m = 0; $m < 6; $m++) {
            $ms = $start->modify("+$m months");
            $days = (int)$ms->format('t');
            $day = static fn(int $d) => $ms->setDate((int)$ms->format('Y'), (int)$ms->format('m'), min($d, $days));
            $isCurrent = $ms->format('Y-m') === $today->format('Y-m');

            // ---- income
            $add('Monthly allowance from parents', 15000, 'income', 'allowance', $day(1), 'Bank Transfer', 'Sent by Papa');
            if ($m % 3 !== 1) {
                $add('Freelance — logo design for ' . $pick($clients), $r(2500, 6000, 100), 'income', 'freelance', $day(mt_rand(14, 24)), 'UPI');
            }
            if ($m === 1) {
                $add('Merit scholarship (semester)', 8000, 'income', 'scholarship', $day(9), 'Bank Transfer');
            }
            if ($m === 3) {
                $add('Diwali gift from grandparents', 2000, 'income', 'gift', $day(2), 'Cash');
            }
            if ($m === 4) {
                $add('Teaching assistant stipend', 3000, 'income', 'parttime', $day(28), 'Bank Transfer');
            }

            // ---- fixed / recurring expenses
            $add('Hostel fees', 4500, 'expense', 'accommodation', $day(5), 'Net Banking', 'Monthly hostel & mess');
            $add('Coursera Plus', 499, 'expense', 'subscriptions', $day(8), 'Debit Card');
            $add('Hostel Wi-Fi (shared)', 350, 'expense', 'other', $day(10), 'UPI');
            $add('Spotify Premium Student', 59, 'expense', 'subscriptions', $day(12), 'UPI');
            $add('Phone recharge — Jio', 299, 'expense', 'other', $day(15), 'UPI');
            $add('Netflix Mobile', 149, 'expense', 'subscriptions', $day(20), 'Debit Card');
            if (!$isCurrent) {
                $add('Gym membership', 600, 'expense', 'other', $day(7), 'UPI');
            }

            // ---- daily life
            for ($d = 1; $d <= $days; $d++) {
                $date = $day($d);
                if (mt_rand(1, 100) <= 62) {
                    $add($pick($canteen), $r(40, 180, 5), 'expense', 'food', $date, mt_rand(0, 3) ? 'UPI' : 'Cash');
                }
                if (mt_rand(1, 100) <= 38) {
                    $add($pick($rides), $r(30, 140, 5), 'expense', 'transport', $date, mt_rand(0, 2) ? 'UPI' : 'Cash');
                }
                if (mt_rand(1, 100) <= 9) {
                    $add($pick($treats), $r(180, 450), 'expense', 'food', $date, 'UPI');
                }
            }
            for ($i = 0; $i < 3; $i++) {
                $add($pick($grocery), $r(320, 880), 'expense', 'food', $day(mt_rand(1, $days)), $pick(['UPI', 'Debit Card']));
            }
            for ($i = 0, $n = mt_rand(1, 2); $i < $n; $i++) {
                $add($pick($books), $r(120, 650), 'expense', 'education', $day(mt_rand(1, $days)), $pick(['UPI', 'Cash']));
            }
            for ($i = 0, $n = mt_rand(1, 2); $i < $n; $i++) {
                $add($pick($shop), $r(450, 1600, 50), 'expense', 'shopping', $day(mt_rand(1, $days)), $pick(['UPI', 'Credit Card', 'Debit Card']));
            }
            for ($i = 0, $n = mt_rand(1, 2); $i < $n; $i++) {
                $f = $pick($fun);
                $add($f, str_contains($f, 'trip') ? $r(900, 1500, 50) : $r(220, 480), 'expense', 'entertainment', $day(mt_rand(1, $days)), 'UPI');
            }
            if ($m === 3) {
                $add('College fest pass — Moksha', 500, 'expense', 'entertainment', $day(18), 'UPI', 'Annual cultural fest');
            }
            $add('Laundry', 150, 'expense', 'other', $day(mt_rand(3, 12)), 'Cash');
            $add('Laundry', 150, 'expense', 'other', $day(mt_rand(16, 27)), 'Cash');
            if ($m % 2 === 0) {
                $add('Uber to railway station', $r(220, 340), 'expense', 'transport', $day(mt_rand(20, 28)), 'UPI', 'Trip home');
            }
        }

        // ---- budgets
        $b = $pdo->prepare('INSERT INTO budgets (user_id, category, amount, is_demo) VALUES (?,?,?,1)');
        $existing = $pdo->prepare('SELECT category FROM budgets WHERE user_id = ?');
        $existing->execute([$userId]);
        $taken = $existing->fetchAll(PDO::FETCH_COLUMN);
        foreach (['food' => 5500, 'transport' => 1500, 'shopping' => 2000, 'education' => 1200, 'entertainment' => 1000, 'subscriptions' => 700, 'accommodation' => 4500] as $cat => $amt) {
            if (!in_array($cat, $taken, true)) {
                $b->execute([$userId, $cat, $amt]);
            }
        }

        // ---- savings goals + contributions
        $g = $pdo->prepare('INSERT INTO savings_goals (user_id, name, icon, target_amount, deadline, completed_at, is_demo, created_at) VALUES (?,?,?,?,?,?,1,?)');
        $c = $pdo->prepare('INSERT INTO savings_contributions (goal_id, user_id, amount, note, contributed_on, is_demo) VALUES (?,?,?,?,?,1)');
        $goals = [
            ['New Laptop',         'laptop',     65000, '+6 months',  10000, 'Saved from summer internship', 2500, 0],
            ['Emergency Fund',     'shield',     20000, '+8 months',   3000, 'Starting the safety net',      1500, 0],
            ['College Trip — Goa', 'plane',      12000, '+2 months',      0, null,                           1600, 0],
            ['New Phone',          'smartphone', 30000, '+10 months',  2500, 'Sold old phone',               1000, 3],
        ];
        $createdAt = $start->format('Y-m-d 10:00:00');
        foreach ($goals as [$name, $icon, $target, $dl, $initial, $initialNote, $monthly, $fromMonth]) {
            $g->execute([$userId, $name, $icon, $target, $today->modify($dl)->format('Y-m-d'), null, $createdAt]);
            $gid = (int)$pdo->lastInsertId();
            if ($initial > 0) {
                $c->execute([$gid, $userId, $initial, $initialNote, $start->modify('+1 day')->format('Y-m-d')]);
            }
            for ($m = $fromMonth; $m < 6; $m++) {
                $d = $start->modify("+$m months")->modify('+2 days');
                if ($d <= $today) {
                    $c->execute([$gid, $userId, $monthly, 'Monthly saving', $d->format('Y-m-d')]);
                }
            }
        }
        $doneAt = $today->modify('-2 months')->modify('-6 days');
        $g->execute([$userId, 'Noise-cancelling Headphones', 'headphones', 4500, $doneAt->format('Y-m-d'), $doneAt->format('Y-m-d 18:30:00'), $createdAt]);
        $gid = (int)$pdo->lastInsertId();
        $c->execute([$gid, $userId, 2500, 'Birthday money', $start->modify('+4 days')->format('Y-m-d')]);
        $c->execute([$gid, $userId, 2000, 'Final top-up', $doneAt->format('Y-m-d')]);

        // ---- recurring payments (next due computed from today)
        $rp = $pdo->prepare('INSERT INTO recurring_payments (user_id, name, amount, category, frequency, next_due, payment_method, last_paid_on, is_demo) VALUES (?,?,?,?,?,?,?,?,1)');
        $monthlyItems = [
            ['Hostel Fees', 4500, 'accommodation', 5, 'Net Banking'],
            ['Coursera Plus', 499, 'subscriptions', 8, 'Debit Card'],
            ['Hostel Wi-Fi', 350, 'other', 10, 'UPI'],
            ['Spotify Premium Student', 59, 'subscriptions', 12, 'UPI'],
            ['Phone Recharge — Jio', 299, 'other', 15, 'UPI'],
            ['Netflix Mobile', 149, 'subscriptions', 20, 'Debit Card'],
        ];
        $dayNow = (int)$today->format('j');
        foreach ($monthlyItems as [$name, $amt, $cat, $dueDay, $method]) {
            $thisMonth = $today->setDate((int)$today->format('Y'), (int)$today->format('m'), $dueDay);
            if ($dueDay <= $dayNow) {
                $next = $thisMonth->modify('+1 month');
                $last = $thisMonth;
            } else {
                $next = $thisMonth;
                $last = $thisMonth->modify('-1 month');
            }
            $rp->execute([$userId, $name, $amt, $cat, 'monthly', $next->format('Y-m-d'), $method, $last->format('Y-m-d')]);
        }
        // Gym: left unpaid this month so the "overdue" state is visible.
        $gymDue = $today->setDate((int)$today->format('Y'), (int)$today->format('m'), 7);
        if ($gymDue > $today) {
            $gymDue = $today->modify('-2 days');
        }
        $rp->execute([$userId, 'Gym Membership', 600, 'other', 'monthly', $gymDue->format('Y-m-d'), 'UPI', $gymDue->modify('-1 month')->format('Y-m-d')]);
        $rp->execute([$userId, 'Tuition Fees (Semester)', 42000, 'education', 'semester', $today->modify('+1 month')->modify('first day of this month')->modify('+9 days')->format('Y-m-d'), 'Net Banking', null]);

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function fm_clear_demo_data(int $userId): void
{
    $pdo = db();
    $pdo->beginTransaction();
    q('DELETE FROM savings_contributions WHERE user_id = ? AND is_demo = 1', [$userId]);
    q('DELETE FROM savings_goals WHERE user_id = ? AND is_demo = 1', [$userId]);
    q('DELETE FROM transactions WHERE user_id = ? AND is_demo = 1', [$userId]);
    q('DELETE FROM budgets WHERE user_id = ? AND is_demo = 1', [$userId]);
    q('DELETE FROM recurring_payments WHERE user_id = ? AND is_demo = 1', [$userId]);
    $pdo->commit();
}

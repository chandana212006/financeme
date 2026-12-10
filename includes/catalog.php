<?php
/** Shared reference data. Sent to the browser in the bootstrap payload so JS and PHP validate against the same lists. */

const FM_EXPENSE_CATEGORIES = [
    'food'          => ['label' => 'Food & Dining',   'icon' => 'utensils'],
    'transport'     => ['label' => 'Transportation',  'icon' => 'train-front'],
    'shopping'      => ['label' => 'Shopping',        'icon' => 'shopping-bag'],
    'education'     => ['label' => 'Education',       'icon' => 'graduation-cap'],
    'entertainment' => ['label' => 'Entertainment',   'icon' => 'clapperboard'],
    'subscriptions' => ['label' => 'Subscriptions',   'icon' => 'repeat'],
    'accommodation' => ['label' => 'Accommodation',   'icon' => 'building-2'],
    'other'         => ['label' => 'Other',           'icon' => 'shapes'],
];

const FM_INCOME_CATEGORIES = [
    'allowance'    => ['label' => 'Allowance',     'icon' => 'hand-coins'],
    'freelance'    => ['label' => 'Freelance',     'icon' => 'laptop'],
    'scholarship'  => ['label' => 'Scholarship',   'icon' => 'award'],
    'parttime'     => ['label' => 'Part-time Job', 'icon' => 'briefcase'],
    'gift'         => ['label' => 'Gift',          'icon' => 'gift'],
    'other_income' => ['label' => 'Other Income',  'icon' => 'circle-plus'],
];

const FM_PAYMENT_METHODS = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking', 'Wallet', 'Bank Transfer'];

const FM_CURRENCIES = [
    'INR' => 'Indian Rupee (₹)', 'USD' => 'US Dollar ($)', 'EUR' => 'Euro (€)', 'GBP' => 'British Pound (£)',
    'AUD' => 'Australian Dollar (A$)', 'CAD' => 'Canadian Dollar (C$)', 'SGD' => 'Singapore Dollar (S$)',
    'AED' => 'UAE Dirham (د.إ)', 'JPY' => 'Japanese Yen (¥)',
];

const FM_FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'semester', 'yearly'];

const FM_ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Masters', 'PhD'];

const FM_GOAL_ICONS = ['laptop', 'shield', 'plane', 'smartphone', 'headphones', 'bike', 'camera', 'book-open', 'gamepad-2', 'gift', 'target', 'piggy-bank'];

function fm_catalog(): array
{
    return [
        'expenseCategories' => FM_EXPENSE_CATEGORIES,
        'incomeCategories'  => FM_INCOME_CATEGORIES,
        'paymentMethods'    => FM_PAYMENT_METHODS,
        'currencies'        => FM_CURRENCIES,
        'frequencies'       => FM_FREQUENCIES,
        'academicYears'     => FM_ACADEMIC_YEARS,
        'goalIcons'         => FM_GOAL_ICONS,
    ];
}

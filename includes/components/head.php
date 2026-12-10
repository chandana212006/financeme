<?php /** Shared <head>. Expects $pageTitle. */ ?>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="csrf-token" content="<?= htmlspecialchars(csrf_token(), ENT_QUOTES) ?>">
<meta name="theme-color" content="#ffffff">
<title><?= htmlspecialchars($pageTitle ?? 'financeme', ENT_QUOTES) ?></title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='%230f766e'/><path d='M12 24V12.5a3.5 3.5 0 0 1 3.5-3.5H20M10 16h8' stroke='white' stroke-width='3' fill='none' stroke-linecap='round'/></svg>">
<link rel="stylesheet" href="<?= asset('assets/css/app.css') ?>">
<script>
  // Apply theme before first paint to avoid a flash.
  (function () {
    var t = localStorage.getItem('fm-theme') || 'system';
    var dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (localStorage.getItem('fm-collapsed') === '1') document.documentElement.classList.add('pre-collapsed');
  })();
</script>

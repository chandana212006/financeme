<?php
/** Sidebar navigation component. */
$navMain = [
    ['overview', 'Overview', 'layout-dashboard'],
    ['transactions', 'Transactions', 'arrow-left-right'],
    ['budgets', 'Budgets', 'wallet-cards'],
    ['goals', 'Savings goals', 'piggy-bank'],
    ['recurring', 'Recurring payments', 'calendar-clock'],
    ['analytics', 'Analytics', 'chart-no-axes-combined'],
];
$navAccount = [
    ['profile', 'Profile', 'user-round'],
    ['settings', 'Settings', 'settings'],
];
?>
<aside class="sidebar" id="sidebar" aria-label="Main navigation">
  <div class="sidebar-head">
    <a class="brand" href="#/overview" aria-label="financeme, go to overview">
      <span class="brand-full">financeme</span><span class="brand-short" aria-hidden="true">fm</span>
    </a>
    <button class="icon-btn sm collapse-btn" id="collapseBtn" type="button" aria-label="Collapse sidebar" title="Collapse sidebar">
      <i data-lucide="panel-left-close"></i>
    </button>
  </div>

  <nav class="nav">
    <?php foreach ($navMain as [$route, $label, $icon]): ?>
      <a class="nav-link" href="#/<?= $route ?>" data-route="<?= $route ?>" title="<?= $label ?>">
        <i data-lucide="<?= $icon ?>"></i><span class="nav-label"><?= $label ?></span>
        <?php if ($route === 'recurring'): ?><span class="nav-badge" id="navBillBadge" hidden></span><?php endif; ?>
      </a>
    <?php endforeach; ?>
  </nav>

  <div class="nav-sep" role="separator"></div>

  <nav class="nav" aria-label="Account">
    <?php foreach ($navAccount as [$route, $label, $icon]): ?>
      <a class="nav-link" href="#/<?= $route ?>" data-route="<?= $route ?>" title="<?= $label ?>">
        <i data-lucide="<?= $icon ?>"></i><span class="nav-label"><?= $label ?></span>
      </a>
    <?php endforeach; ?>
  </nav>

  <div class="sidebar-spacer"></div>

  <div class="sidebar-user">
    <a href="#/profile" class="avatar sm" id="sidebarAvatar" aria-label="Open profile"></a>
    <div class="meta">
      <b id="sidebarName"></b>
      <small id="sidebarUni"></small>
    </div>
  </div>
</aside>
<div class="scrim" id="scrim"></div>

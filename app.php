<?php
require_once __DIR__ . '/includes/bootstrap.php';
if (!current_user_id() || !current_user()) {
    header('Location: login.php');
    exit;
}
$pageTitle = 'financeme';
?>
<!doctype html>
<html lang="en">
<head>
  <?php include __DIR__ . '/includes/components/head.php'; ?>
</head>
<body>
  <div class="app" id="app">
    <?php include __DIR__ . '/includes/components/sidebar.php'; ?>

    <div class="main">
      <?php include __DIR__ . '/includes/components/navbar.php'; ?>
      <main class="content" id="content" tabindex="-1">
        <!-- loading state, replaced once data loads -->
        <div class="page" id="bootSkeleton" aria-busy="true" aria-label="Loading">
          <div class="skeleton sk-title" style="width:160px"></div>
          <div class="skeleton sk-line" style="width:320px;margin-bottom:32px"></div>
          <div class="figures">
            <?php for ($i = 0; $i < 4; $i++): ?>
              <div class="figure"><div class="skeleton sk-line" style="width:50%"></div><div class="skeleton sk-title"></div><div class="skeleton sk-line" style="width:70%"></div></div>
            <?php endfor; ?>
          </div>
          <div class="cols cols-2-1 mt">
            <div><div class="skeleton sk-line" style="width:120px"></div><div class="skeleton" style="height:280px;margin-top:12px"></div></div>
            <div><div class="skeleton sk-line" style="width:120px"></div><div class="skeleton" style="height:280px;margin-top:12px"></div></div>
          </div>
        </div>
      </main>
    </div>

    <nav class="bottom-nav" aria-label="Mobile navigation">
      <a href="#/overview" data-route="overview"><i data-lucide="layout-dashboard"></i>Home</a>
      <a href="#/transactions" data-route="transactions"><i data-lucide="arrow-left-right"></i>Activity</a>
      <a href="#/budgets" data-route="budgets"><i data-lucide="wallet-cards"></i>Budgets</a>
      <a href="#/goals" data-route="goals"><i data-lucide="piggy-bank"></i>Goals</a>
      <button type="button" id="moreBtn"><i data-lucide="menu"></i>More</button>
    </nav>
  </div>

  <div class="toast-stack" id="toasts" aria-live="polite"></div>
  <div id="modals"></div>

  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"></script>
  <script src="<?= asset('assets/js/core/utils.js') ?>"></script>
  <script src="<?= asset('assets/js/core/api.js') ?>"></script>
  <script src="<?= asset('assets/js/core/store.js') ?>"></script>
  <script src="<?= asset('assets/js/components/ui.js') ?>"></script>
  <script src="<?= asset('assets/js/components/charts.js') ?>"></script>
  <script src="<?= asset('assets/js/components/widgets.js') ?>"></script>
  <script src="<?= asset('assets/js/components/forms.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/overview.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/transactions.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/budgets.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/goals.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/recurring.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/analytics.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/profile.js') ?>"></script>
  <script src="<?= asset('assets/js/pages/settings.js') ?>"></script>
  <script src="<?= asset('assets/js/app.js') ?>"></script>
</body>
</html>

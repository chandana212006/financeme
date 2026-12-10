<?php
require_once __DIR__ . '/includes/bootstrap.php';
if (current_user_id() && current_user()) {
    header('Location: app.php');
    exit;
}
$dbError = null;
try {
    db();
} catch (Throwable $e) {
    $dbError = $e->getMessage();
}
$pageTitle = 'Sign in · financeme';
?>
<!doctype html>
<html lang="en">
<head>
  <?php include __DIR__ . '/includes/components/head.php'; ?>
  <link rel="stylesheet" href="<?= asset('assets/css/auth.css') ?>">
</head>
<body class="auth-body">
  <main class="auth">
    <div class="auth-box">
      <p class="auth-brand">financeme</p>

      <?php if ($dbError): ?>
        <div class="notice danger" role="alert">
          <i data-lucide="circle-alert"></i>
          <div class="n-text">
            <b>Cannot connect to the database.</b>
            Check the credentials in <code>config/config.local.php</code> or the <code>FM_DB_*</code> environment variables. Details: <?= htmlspecialchars($dbError, ENT_QUOTES) ?>
          </div>
        </div>
      <?php endif; ?>

      <div class="seg block auth-tabs" role="group" aria-label="Sign in or create account">
        <button type="button" class="active" data-tab="login" aria-pressed="true">Sign in</button>
        <button type="button" data-tab="register" aria-pressed="false">Create account</button>
      </div>

      <form id="loginForm" class="auth-form" novalidate>
        <div class="auth-head">
          <h1>Sign in</h1>
          <p>Track your allowance, spending, budgets and savings goals.</p>
        </div>
        <div class="field"><label for="li-email">Email</label><input class="input" id="li-email" name="email" type="email" autocomplete="email" required><div class="field-error"></div></div>
        <div class="field"><label for="li-pass">Password</label><input class="input" id="li-pass" name="password" type="password" autocomplete="current-password" required><div class="field-error"></div></div>
        <div class="form-error" role="alert" hidden></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">Sign in</button>
      </form>

      <form id="registerForm" class="auth-form" novalidate hidden>
        <div class="auth-head">
          <h1>Create an account</h1>
          <p>Use your own email. You can add your college details later.</p>
        </div>
        <div class="field"><label for="rg-name">Full name</label><input class="input" id="rg-name" name="name" autocomplete="name" required><div class="field-error"></div></div>
        <div class="field"><label for="rg-email">Email</label><input class="input" id="rg-email" name="email" type="email" autocomplete="email" required><div class="field-error"></div></div>
        <div class="field"><label for="rg-uni">University or college <span class="opt">(optional)</span></label><input class="input" id="rg-uni" name="university" autocomplete="organization"><div class="field-error"></div></div>
        <div class="field"><label for="rg-pass">Password</label><input class="input" id="rg-pass" name="password" type="password" autocomplete="new-password" aria-describedby="rg-pass-hint" required><div class="field-hint" id="rg-pass-hint">At least 8 characters, with a letter and a number.</div><div class="field-error"></div></div>
        <label class="check"><input type="checkbox" name="sample" checked> <span>Add sample data <small>Marked as Sample. You can clear it in Settings.</small></span></label>
        <div class="form-error" role="alert" hidden></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">Create account</button>
      </form>

      <div class="auth-demo">
        <button class="btn btn-secondary btn-block" id="demoBtn" type="button">Try the demo account</button>
        <p>Opens a temporary account with sample data. It is deleted when you log out.</p>
      </div>
    </div>
  </main>

  <script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"></script>
  <script src="<?= asset('assets/js/auth.js') ?>"></script>
</body>
</html>

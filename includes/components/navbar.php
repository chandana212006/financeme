<?php /** Top bar: search, quick add, month, theme, notifications, account menu. */ ?>
<header class="topbar" id="topbar">
  <button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Open menu"><i data-lucide="menu"></i></button>

  <div class="search" id="globalSearch" role="search">
    <i data-lucide="search"></i>
    <input type="search" id="searchInput" placeholder="Search" autocomplete="off" aria-label="Search transactions, goals and payments">
    <span class="kbd" id="searchKbd" aria-hidden="true">Ctrl K</span>
    <div class="search-results" id="searchResults" hidden></div>
  </div>

  <div class="topbar-actions">
    <button class="icon-btn search-toggle" id="searchToggle" type="button" aria-label="Search"><i data-lucide="search"></i></button>
    <button class="icon-btn bordered quick-add" id="fab" type="button" aria-label="Add transaction" title="Add transaction (N)"><i data-lucide="plus"></i></button>

    <div class="month-picker" id="monthPicker">
      <button class="month-btn" id="monthBtn" type="button" aria-haspopup="true" aria-label="Choose month">
        <i data-lucide="calendar"></i><span id="monthLabel"></span><i data-lucide="chevron-down"></i>
      </button>
      <div class="dropdown month-menu" id="monthMenu" role="dialog" aria-label="Choose month"></div>
    </div>

    <button class="icon-btn theme-toggle" id="themeToggle" type="button" aria-label="Switch to dark mode" title="Switch to dark mode">
      <i data-lucide="moon"></i>
    </button>

    <div style="position:relative">
      <button class="icon-btn" id="notifBtn" type="button" aria-label="Notifications" aria-haspopup="true"><i data-lucide="bell"></i><span class="dot" id="notifDot" hidden></span></button>
      <div class="dropdown notif-panel" id="notifPanel">
        <div class="notif-head"><b>Notifications</b><span id="notifCount">0</span></div>
        <div class="notif-list" id="notifList"></div>
      </div>
    </div>

    <div style="position:relative">
      <button class="profile-btn" id="profileBtn" type="button" aria-haspopup="true" aria-label="Account menu">
        <span class="avatar sm" id="topAvatar"></span>
        <span class="pb-name" id="topName"></span>
        <i data-lucide="chevron-down"></i>
      </button>
      <div class="dropdown" id="profileMenu">
        <div class="dd-head"><b id="ddName"></b><small id="ddUni"></small></div>
        <div class="dd-sep"></div>
        <a class="dd-item" href="#/profile"><i data-lucide="user-round"></i> Profile</a>
        <a class="dd-item" href="#/settings"><i data-lucide="settings"></i> Settings</a>
        <button class="dd-item" type="button" data-action="export-csv"><i data-lucide="download"></i> Export transactions (CSV)</button>
        <div class="dd-sep"></div>
        <button class="dd-item danger" type="button" data-action="logout"><i data-lucide="log-out"></i> Log out</button>
      </div>
    </div>
  </div>
</header>

/*
 * PlazaPanel 2.0 — Hybrid layout behaviour (v2).
 * Supersedes plazapanel-drawer.js (kept on disk, not loaded in hybrid layout).
 *
 * v2 change: the MAIN MENU (#topnav-container, nav_top) lives in the TOP BAR
 * on desktop and is moved back into the sidebar drawer on mobile, so the
 * sidebar holds ONLY the submenus (#sidebar, nav_left) + Latest News.
 * ISPConfig fills #topnav-container / #sidebar by ID via AJAX (nav.php),
 * so moving the container node itself is safe: its links, data-capp and
 * data-load-content hooks move with it, and the fill finds it by ID wherever
 * it currently is. This script never edits ISPConfig's links or hooks.
 *
 * Latest News (#sidebar content on the dashboard module) is collapsed by
 * default: hybrid.js inserts a toggle button in front of its header and the
 * news list is hidden until the user expands it. Without JS the news list
 * simply shows as before.
 *
 * v2.2.4: mobile menu root-cause fix (stock responsive.min.css hides
 * #sidebar below 670px — now re-declared inside the drawer), closed
 * drawer is visibility:hidden + inert, drawer gets its own close button
 * (the overlay covers the hamburger while open), and the sidebar
 * collapse toggle works on every screen with its state kept across
 * breakpoints.
 */
(function () {
  "use strict";

  function init() {
    var toggle = document.getElementById("pp-mobile-toggle");
    var overlay = document.getElementById("pp-mobile-overlay");
    var sidebar = document.getElementById("pp-sidebar");
    var collapseBtn = document.getElementById("pp-sidebar-toggle");
    var desktopSlot = document.getElementById("pp-topnav-desktop-slot");
    var mobileSlot = document.getElementById("pp-topnav-mobile-slot");
    var topnav = document.getElementById("topnav-container");

    /* Logged out: no sidebar, nothing to do. */
    if (!sidebar) return;

    var mq = window.matchMedia("(max-width: 991px)");

    /* ---- Main menu placement: top bar (desktop) / drawer (mobile) ---- */
    function relocateTopNav() {
      if (!topnav) return;
      if (mq.matches) {
        if (mobileSlot && topnav.parentElement !== mobileSlot) {
          mobileSlot.appendChild(topnav);
        }
      } else {
        if (desktopSlot && topnav.parentElement !== desktopSlot) {
          desktopSlot.appendChild(topnav);
        }
      }
    }

    function setOpen(open) {
      var value = Boolean(open && mq.matches);
      document.body.classList.toggle("pp-menu-open", value);
      if (toggle) {
        toggle.setAttribute("aria-expanded", String(value));
        toggle.setAttribute("aria-label", value ? "Close navigation" : "Open navigation");
      }
      if (overlay) overlay.setAttribute("aria-hidden", String(!value));
      if (sidebar) {
        sidebar.setAttribute("aria-hidden", String(!value && mq.matches));
        /* Closed drawer on mobile: inert so its links can't be tabbed to
           while it sits translated off-screen (CSS also hides it). */
        if ("inert" in sidebar) sidebar.inert = Boolean(mq.matches && !value);
      }
    }

    function setCollapsed(collapsed) {
      collapsed = Boolean(collapsed);
      document.body.classList.toggle("pp-sidebar-collapsed", collapsed);
      if (collapseBtn) {
        collapseBtn.setAttribute("aria-expanded", String(!collapsed));
        collapseBtn.textContent = collapsed ? "\u00bb" : "\u00ab";
        collapseBtn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
        collapseBtn.setAttribute("title", collapsed ? "Expand sidebar" : "Collapse sidebar");
      }
      try { localStorage.setItem("pp-sidebar-collapsed", collapsed ? "1" : "0"); } catch (e) {}
    }

    /* ---- Latest News: expanded by default (Chidi, Dec 7) ---- */
    /* v2.2.6 fix: the news <header>s live inside the inner
       <div id="sidebar">, not in the <aside id="pp-sidebar"> this
       script calls `sidebar`. The old code queried ":scope > header"
       on the aside, found nothing, and Latest News never collapsed
       (it stayed expanded in the user's photos). The collapsed
       classes also belong on #sidebar (the CSS selectors are
       `#pp-sidebar #sidebar.pp-news-collapsed ...`). */
    var navSide = document.getElementById("sidebar");
    function setupNewsToggle() {
      if (!navSide) return;
      var headers = navSide.querySelectorAll(":scope > header");
      var newsHeader = null;
      var i;
      for (i = 0; i < headers.length; i++) {
        if (/latest news/i.test(headers[i].textContent || "")) {
          newsHeader = headers[i];
          break;
        }
      }
      /* The news <ul> IS a #sub-navigation in the real sidenav
         template, so `ul:not(#sub-navigation)` never hid it. Tag it
         .pp-news-list so the v2.2.6 CSS can hide it when collapsed. */
      var newsList = newsHeader ? newsHeader.nextElementSibling : null;
      if (newsList && newsList.tagName === "UL") newsList.classList.add("pp-news-list");
      if (!newsHeader) {
        /* No news section in the current module: clear news state so
           submenu headers are never hidden by the news CSS. */
        navSide.classList.remove("pp-news-present", "pp-news-collapsed");
        return;
      }
      navSide.classList.add("pp-news-present");
      if (navSide.querySelector(".pp-news-toggle")) {
        if (!navSide.classList.contains("pp-news-collapsed") &&
            !navSide.classList.contains("pp-news-expanded")) {
          navSide.classList.add("pp-news-expanded");
        }
        return;
      }
      navSide.classList.add("pp-news-expanded");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pp-news-toggle";
      btn.setAttribute("aria-expanded", "true");
      btn.innerHTML = '<span>Latest News</span><span class="pp-news-chevron" aria-hidden="true">&#9656;</span>';
      btn.addEventListener("click", function () {
        var collapsed = navSide.classList.toggle("pp-news-collapsed");
        btn.setAttribute("aria-expanded", String(!collapsed));
        try { window.localStorage.setItem("pp-news-collapsed", collapsed ? "1" : "0"); } catch (e) {}
      });
      newsHeader.parentNode.insertBefore(btn, newsHeader);
    }

    /* ---- Modules accordion (mobile drawer, v2.2.6) ----
       ISPConfig only serves submenus for the CURRENT module
       (nav.php?nav=side reads the session module; there is no
       per-module submenu endpoint), so the drawer cannot show every
       module's submenus at once. Instead the drawer now leads with
       the current module's submenus (#sidebar, order 1 in CSS) and
       the 8 top-level links sit below in a collapsible "Modules"
       group. Default: collapsed when the sidebar has real submenu
       items, expanded on the dashboard (where #sidebar is only
       Latest News). A manual toggle is remembered in localStorage. */
    var modulesManual = null;
    try { modulesManual = window.localStorage.getItem("pp-mobile-modules-collapsed"); } catch (e) {}
    var modulesBtn = null;
    function modulesHasSubmenus() {
      if (!sidebar) return false;
      var lists = sidebar.querySelectorAll("#sub-navigation:not(.pp-news-list) li");
      return lists.length > 0;
    }
    function applyModulesToggle() {
      if (!sidebar || !modulesBtn) return;
      var collapsed;
      if (modulesManual !== null) collapsed = modulesManual === "1";
      else collapsed = modulesHasSubmenus();
      sidebar.classList.toggle("pp-topnav-collapsed", collapsed);
      modulesBtn.setAttribute("aria-expanded", String(!collapsed));
    }
    function setupModulesToggle() {
      if (!mobileSlot || mobileSlot.querySelector(".pp-modules-toggle")) { applyModulesToggle(); return; }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pp-modules-toggle";
      btn.setAttribute("aria-expanded", "true");
      btn.innerHTML = '<span>Modules</span><span class="pp-modules-chevron" aria-hidden="true">&#9656;</span>';
      btn.addEventListener("click", function () {
        var collapsed = !sidebar.classList.contains("pp-topnav-collapsed");
        sidebar.classList.toggle("pp-topnav-collapsed", collapsed);
        btn.setAttribute("aria-expanded", String(!collapsed));
        modulesManual = collapsed ? "1" : "0";
        try { window.localStorage.setItem("pp-mobile-modules-collapsed", modulesManual); } catch (e) {}
      });
      mobileSlot.insertBefore(btn, mobileSlot.firstChild);
      modulesBtn = btn;
      applyModulesToggle();
    }

    /* In-drawer close button (mobile only, hidden by CSS on desktop):
       #pp-mobile-overlay covers the whole viewport — including the top
       bar — while the drawer is open, so the hamburger itself cannot be
       tapped to close the drawer. The drawer gets its own close control;
       overlay tap, ESC and link tap still close it too. */
    function setupDrawerClose() {
      if (!sidebar || sidebar.querySelector(".pp-sidebar-close")) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pp-sidebar-close";
      btn.setAttribute("aria-label", "Close navigation");
      btn.innerHTML = '<span class="pp-sidebar-close-label">Menu</span><span class="pp-sidebar-close-x" aria-hidden="true">&times;</span>';
      btn.addEventListener("click", function () {
        setOpen(false);
        if (toggle) toggle.focus();
      });
      sidebar.insertBefore(btn, sidebar.firstChild);
    }

    /* Re-apply the news toggle whenever ISPConfig replaces #sidebar
       content (module change reloads nav.php?nav=side). The duplicate
       guard in setupNewsToggle prevents re-inserting the button. */
    /* v2.2.6 fix: ISPConfig fills #sidebar via innerHTML, so the
       observer must watch that element (childList), not the aside
       with subtree:false — the old observer never fired for nav
       fills, which is why the news toggle also never appeared after
       a module switch. */
    var navSideEl = document.getElementById("sidebar");
    if (navSideEl && window.MutationObserver) {
      var sidebarObserver = new MutationObserver(function () {
        setupNewsToggle();
        applyModulesToggle();
      });
      sidebarObserver.observe(navSideEl, { childList: true, subtree: false });
    }

    /* Restore collapsed state on every screen (v2.2.4: the toggle works
       on mobile/tablet too, so the state is no longer desktop-only). */
    try {
      if (localStorage.getItem("pp-sidebar-collapsed") === "1") {
        setCollapsed(true);
      }
    } catch (e) {}

    relocateTopNav();
    setupNewsToggle();
    setupModulesToggle();
    setupDrawerClose();
    setOpen(false); /* establishes initial inert / aria state */

    if (toggle) {
      toggle.addEventListener("click", function () {
        setOpen(!document.body.classList.contains("pp-menu-open"));
      });
    }
    if (overlay) {
      overlay.addEventListener("click", function () { setOpen(false); });
    }
    if (collapseBtn) {
      collapseBtn.addEventListener("click", function () {
        setCollapsed(!document.body.classList.contains("pp-sidebar-collapsed"));
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && document.body.classList.contains("pp-menu-open")) {
        setOpen(false);
        if (toggle) toggle.focus();
      }
    });
    /* Close the mobile drawer when a navigation link inside it is used. */
    sidebar.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (link && mq.matches) setOpen(false);
    });

    function onBreakpointChange() {
      setOpen(false);
      relocateTopNav();
      /* v2.2.4: collapsed state is kept across breakpoints now — the
         toggle exists on mobile/tablet too, so stripping the class here
         would fight the user's persisted choice. */
    }
    if (mq.addEventListener) mq.addEventListener("change", onBreakpointChange);
    else if (mq.addListener) mq.addListener(onBreakpointChange);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

/*
 * PlazaPanel 2.2 — CWP/Sentora grouped icon-grid dashboard.
 *
 * The dashboard is dashlets: dashboard.htm renders leftcol/rightcol loops
 * and the modules dashlet (dashboard/dashlets/templates/modules.htm) is a
 * flat <ul class="modules"> of one <li> per module, each with an icon div,
 * a title div and a "Go to" <a data-capp="..."> link. This file does NOT
 * edit modules.htm or modules.php; it regroups the rendered list in the
 * browser, as a JS enhancement. With JS off (or if grouping fails) the
 * flat module grid still shows, styled by plazapanel-dashboard-cards.css.
 *
 * The dashboard loads via AJAX into #pageContent, so a MutationObserver on
 * #pageContent re-groups every fresh render. Grouped grids are marked
 * data-pp-grouped so a re-scan never re-groups them, and the whole <li>
 * node is moved (never rebuilt), so its icon, title and data-capp / 
 * data-load-content hooks survive untouched. The "Welcome ..." header and
 * the System metrics dashlet (charts) are left exactly as they are.
 *
 * Sections (in order): websites, email, dns, fileman, system, account,
 * more. A section is only created when it holds at least one module card,
 * except "fileman" which holds quick links only and appears only when the
 * sites module is present. Any module name not in the map falls into a
 * final "More" section, so no card is ever lost or hidden.
 *
 * Quick links are real ISPConfig list pages taken from each module's
 * lib/module.conf.php $items; they use data-load-content, which
 * ISPConfig JS (ispconfig.js) already delegates at document level, so
 * they load in place like any other ISPConfig link.
 *
 * Section collapse is persisted in localStorage as pp-dash-section-<key>
 * ("1" = collapsed, "0" = expanded); sections are expanded by default.
 *
 * Known gap (not fixed here): the PlazaPanel File Manager page
 * (sites/plazapanel_filemanager.php) is NOT registered in the current
 * sites/lib/module.conf.php — it only exists in the backup
 * module.conf.php.before-shell-filemanager-20261103. The quick link below
 * still works as a direct page load, but the file manager has no sidebar
 * menu entry until that registration gap is fixed.
 */
(function () {
  "use strict";

  var SECTION_ORDER = ["websites", "email", "dns", "fileman", "system", "account", "more"];

  var SECTIONS = {
    websites: {
      title: "Websites & Domains", icon: "fa-globe", modules: ["sites"],
      quick: [
        { label: "Websites", url: "sites/web_vhost_domain_list.php", icon: "fa-globe" },
        { label: "Subdomains", url: "sites/web_childdomain_list.php", icon: "fa-sitemap" },
        { label: "Databases", url: "sites/database_list.php", icon: "fa-database" },
        { label: "Database Users", url: "sites/database_user_list.php", icon: "fa-user" },
        { label: "Shell Users", url: "sites/shell_user_list.php", icon: "fa-terminal" },
        { label: "Cron Jobs", url: "sites/cron_list.php", icon: "fa-clock-o" },
        { label: "Web Statistics", url: "sites/web_sites_stats.php", icon: "fa-bar-chart" },
        { label: "APS Packages", url: "sites/aps_installedpackages_list.php", icon: "fa-cube" }
      ]
    },
    email: {
      title: "Email", icon: "fa-envelope", modules: ["mail"],
      quick: [
        { label: "Domains", url: "mail/mail_domain_list.php", icon: "fa-at" },
        { label: "Mailboxes", url: "mail/mail_user_list.php", icon: "fa-inbox" },
        { label: "Aliases", url: "mail/mail_alias_list.php", icon: "fa-share" },
        { label: "Forwards", url: "mail/mail_forward_list.php", icon: "fa-arrow-right" },
        { label: "Catchall", url: "mail/mail_domain_catchall_list.php", icon: "fa-inbox" },
        { label: "Fetchmail", url: "mail/mail_get_list.php", icon: "fa-download" },
        { label: "Mail Filters", url: "mail/mail_content_filter_list.php", icon: "fa-filter" },
        { label: "Mailing Lists", url: "mail/mail_mailinglist_list.php", icon: "fa-users" },
        { label: "Spamfilter", url: "mail/spamfilter_policy_list.php", icon: "fa-shield" }
      ]
    },
    dns: {
      title: "DNS", icon: "fa-sitemap", modules: ["dns"],
      quick: [
        { label: "DNS Zones", url: "dns/dns_soa_list.php", icon: "fa-sitemap" },
        { label: "Slave Zones", url: "dns/dns_slave_list.php", icon: "fa-server" },
        { label: "DNS Records", url: "dns/dns_a_list.php", icon: "fa-list" },
        { label: "DNS Wizard", url: "dns/dns_wizard.php", icon: "fa-magic" },
        { label: "Templates", url: "dns/dns_template_list.php", icon: "fa-copy" }
      ]
    },
    fileman: {
      title: "File Management", icon: "fa-folder-open", modules: [],
      quick: [
        { label: "File Manager", url: "sites/plazapanel_filemanager.php", icon: "fa-folder-open" },
        { label: "FTP Accounts", url: "sites/ftp_user_list.php", icon: "fa-upload" },
        { label: "WebDAV Users", url: "sites/webdav_user_list.php", icon: "fa-lock" },
        { label: "Folders", url: "sites/web_folder_list.php", icon: "fa-folder" },
        { label: "Folder Users", url: "sites/web_folder_user_list.php", icon: "fa-user" }
      ]
    },
    system: {
      title: "System & Monitoring", icon: "fa-server", modules: ["monitor", "admin"],
      quick: [
        { label: "Overview", url: "monitor/show_sys_state.php?state=system", icon: "fa-dashboard" },
        { label: "Disk Usage", url: "monitor/show_data.php?type=disk_usage", icon: "fa-hdd-o" },
        { label: "Memory Usage", url: "monitor/show_data.php?type=mem_usage", icon: "fa-tachometer" },
        { label: "Mail Queue", url: "monitor/show_data.php?type=mailq", icon: "fa-envelope" },
        { label: "System Updates", url: "monitor/show_data.php?type=system_update", icon: "fa-refresh" },
        { label: "ISPConfig Log", url: "monitor/log_list.php", icon: "fa-list-alt" },
        { label: "Jobqueue", url: "monitor/datalog_list.php", icon: "fa-tasks" },
        { label: "Server Services", url: "admin/server_list.php", icon: "fa-server" },
        { label: "PHP Versions", url: "admin/server_php_list.php", icon: "fa-code" },
        { label: "Firewall", url: "admin/firewall_list.php", icon: "fa-fire" }
      ]
    },
    account: {
      title: "Clients & Account", icon: "fa-users", modules: ["client", "tools", "help"],
      quick: [
        { label: "Clients", url: "client/client_list.php", icon: "fa-users" },
        { label: "Resellers", url: "client/reseller_list.php", icon: "fa-sitemap" },
        { label: "Client Templates", url: "client/client_template_list.php", icon: "fa-copy" },
        { label: "Client Domains", url: "client/domain_list.php", icon: "fa-globe" },
        { label: "Security Check", url: "tools/security_check.php", icon: "fa-shield" },
        { label: "User Settings", url: "tools/user_settings.php", icon: "fa-cog" }
      ]
    },
    more: {
      title: "More", icon: "fa-ellipsis-h", modules: [], quick: []
    }
  };

  /* Module name -> section key. Anything unmapped lands in "more". */
  function sectionForModule(name) {
    var i, j, key, mods;
    for (i = 0; i < SECTION_ORDER.length; i++) {
      key = SECTION_ORDER[i];
      mods = SECTIONS[key].modules || [];
      for (j = 0; j < mods.length; j++) {
        if (mods[j] === name) return key;
      }
    }
    return "more";
  }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }

  function buildQuickLink(q) {
    var li = document.createElement("li");
    li.className = "pp-quick";
    var a = document.createElement("a");
    a.href = "#";
    a.setAttribute("data-load-content", q.url);
    var icon = document.createElement("span");
    icon.className = "fa " + q.icon;
    icon.setAttribute("aria-hidden", "true");
    var label = document.createElement("span");
    label.className = "pp-quick-title";
    label.textContent = q.label;
    a.appendChild(icon);
    a.appendChild(label);
    li.appendChild(a);
    return li;
  }

  function buildSection(key, cards) {
    var def = SECTIONS[key];
    var section = document.createElement("section");
    section.className = "pp-dash-section";
    section.setAttribute("data-pp-section", key);

    var head = document.createElement("button");
    head.type = "button";
    head.className = "pp-dash-section-head";
    head.setAttribute("aria-expanded", "true");
    var headIcon = document.createElement("span");
    headIcon.className = "fa " + def.icon + " pp-dash-head-icon";
    headIcon.setAttribute("aria-hidden", "true");
    var headTitle = document.createElement("span");
    headTitle.className = "pp-dash-head-title";
    headTitle.textContent = def.title;
    var chevron = document.createElement("span");
    chevron.className = "fa fa-chevron-down pp-dash-chevron";
    chevron.setAttribute("aria-hidden", "true");
    head.appendChild(headIcon);
    head.appendChild(headTitle);
    head.appendChild(chevron);

    var grid = document.createElement("ul");
    grid.className = "modules pp-dash-grid";
    grid.setAttribute("data-pp-grouped", "1");
    var i;
    for (i = 0; i < cards.length; i++) grid.appendChild(cards[i]);
    var quick = def.quick || [];
    for (i = 0; i < quick.length; i++) grid.appendChild(buildQuickLink(quick[i]));

    var storeKey = "pp-dash-section-" + key;
    if (storageGet(storeKey) === "1") {
      section.classList.add("pp-dash-collapsed");
      head.setAttribute("aria-expanded", "false");
    }
    head.addEventListener("click", function () {
      var collapsed = section.classList.toggle("pp-dash-collapsed");
      head.setAttribute("aria-expanded", String(!collapsed));
      storageSet(storeKey, collapsed ? "1" : "0");
    });

    section.appendChild(head);
    section.appendChild(grid);
    return section;
  }

  function groupOneList(ul) {
    var buckets = {};
    var present = {};
    var i, key;
    var children = ul.children;
    for (i = 0; i < children.length; i++) {
      if (children[i].tagName !== "LI") continue;
      var li = children[i];
      var hook = li.querySelector("a[data-capp], button[data-capp]");
      var name = hook ? (hook.getAttribute("data-capp") || "") : "";
      if (name) present[name] = true;
      key = sectionForModule(name);
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(li);
    }

    var wrapper = document.createElement("div");
    wrapper.className = "pp-dash-sections";
    for (i = 0; i < SECTION_ORDER.length; i++) {
      key = SECTION_ORDER[i];
      var cards = buckets[key] || [];
      /* File Management holds quick links only: show it only when the
         sites module is present, so a user without Sites never sees it. */
      if (key === "fileman") {
        if (!present["sites"]) continue;
      } else if (cards.length === 0) {
        /* No module card for this section: skip it, so e.g. a client user
           with no admin/monitor module gets no System section, and no
           quick links to pages they cannot use. */
        continue;
      }
      wrapper.appendChild(buildSection(key, cards));
    }

    /* Replace only the flat list; the <h2>Available Modules</h2> above it
       and every other dashlet stay exactly where they were. */
    if (wrapper.childNodes.length > 0 && ul.parentNode) {
      ul.parentNode.replaceChild(wrapper, ul);
    }
  }

  function groupDashboardModules() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    var lists = pageContent.querySelectorAll("ul.modules:not([data-pp-grouped])");
    var i;
    for (i = 0; i < lists.length; i++) {
      /* Only regroup lists that are not already inside a grouped section. */
      if (lists[i].closest && lists[i].closest(".pp-dash-section")) continue;
      groupOneList(lists[i]);
    }
  }

  function initDashGrouping() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    groupDashboardModules();
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        groupDashboardModules();
      });
      observer.observe(pageContent, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDashGrouping);
  } else {
    initDashGrouping();
  }
})();

/*
 * PlazaPanel 2.2.2 — CWP-style resource strip + Server Information panel.
 *
 * Built ONLY from data ISPConfig already renders or already serves:
 *
 * 1. Resource strip cards come from the dashboard page itself, which
 *    already contains the "Account limits" dashlet (limits.php counts the
 *    logged-in user's real usage per limit: websites, subdomains,
 *    mailboxes, databases, FTP users, DNS zones, cron jobs, clients —
 *    with the real limit beside it, or "Unlimited" for an admin) and the
 *    "Quota" dashlet (per-website disk usage, with a Total in the footer).
 *    The strip reads those rendered tables and moves nothing: the dashlets
 *    stay exactly where they were, further down the page.
 * 2. Disk / Memory strip cards and the Server Information panel come from
 *    three existing read-only Monitor endpoints, fetched in the background
 *    with the same plain GET ISPConfig's own loader uses (no CSRF needed
 *    for GET content pages, no POST, no writes):
 *      monitor/show_sys_state.php  -> server name, OS name+version,
 *        ISPConfig name+version, server state
 *      monitor/show_data.php?type=disk_usage -> filesystem table
 *        (size / used / available / usage% for "/")
 *      monitor/show_data.php?type=mem_usage  -> MemTotal / MemAvailable
 *    Server time is the HTTP Date header of one of those responses —
 *    the server's own clock, never the browser's clock.
 *    Every fetch is fail-soft with an 8s timeout: if it fails, is denied
 *    (e.g. a user without Monitor permission), or parses nothing, that
 *    card / row is simply omitted — never faked, never a placeholder.
 *    If all three fail, the whole Server Information panel is omitted
 *    and the dashboard looks exactly as it did in v2.2.1.
 *
 * v2.2.4: the Server Information panel header is a <button> — the panel
 * is collapsible like the module sections (state in localStorage as
 * pp-serverinfo-collapsed, expanded by default); its rows lay out in
 * 3 columns on wide desktop via plazapanel-hybrid.css.
 *
 * Deliberately NOT shown (no honest theme-only source exists):
 * - Bandwidth / traffic total: web_traffic holds per-site monthly bytes
 *   in the DB and web_sites_stats.php lists them per site, but no page
 *   renders an account total, so there is no number to show.
 * - Server IP: the server table has no IP column and no page renders
 *   one; ISPConfig addresses servers by hostname.
 * - PHP / MySQL versions: not rendered on any dashboard or Monitor page.
 * - CWP "Package" / "Main Domain" / "Nameservers": ISPConfig has no
 *   such account concepts; clients have limits, not packages.
 * - Disk breakdown Files / Email / MySQL / Backups: no such split is
 *   rendered anywhere; the strip shows total website disk (Quota
 *   dashlet) and filesystem disk (Monitor) instead.
 */
(function () {
  "use strict";

  /* Order of strip cards, CWP-style: disk and memory first, then counts. */
  var STRIP_ORDER = ["disk", "memory", "websites", "subdomains", "mailboxes",
    "maildomains", "databases", "ftp", "dns", "cron", "clients", "webdisk"];

  /* Limits-table label substring -> strip card. Quota-type rows ("Assigned
     ... quota") are skipped: they are MB assignments, not counts. */
  var STRIP_MAP = [
    { match: "web domains", key: "websites", label: "Websites", icon: "fa-globe", url: "sites/web_vhost_domain_list.php" },
    { match: "web subdomains", key: "subdomains", label: "Subdomains", icon: "fa-sitemap", url: "sites/web_childdomain_list.php" },
    { match: "mailboxes", key: "mailboxes", label: "Mailboxes", icon: "fa-inbox", url: "mail/mail_user_list.php" },
    { match: "email domains", key: "maildomains", label: "Email Domains", icon: "fa-at", url: "mail/mail_domain_list.php" },
    { match: "databases", key: "databases", label: "Databases", icon: "fa-database", url: "sites/database_list.php" },
    { match: "ftp users", key: "ftp", label: "FTP Accounts", icon: "fa-upload", url: "sites/ftp_user_list.php" },
    { match: "shell users", key: "shell", label: "Shell Users", icon: "fa-terminal", url: "sites/shell_user_list.php" },
    { match: "dns zones", key: "dns", label: "DNS Zones", icon: "fa-sitemap", url: "dns/dns_soa_list.php" },
    { match: "dns records", key: "dnsrecords", label: "DNS Records", icon: "fa-list", url: "dns/dns_a_list.php" },
    { match: "cron jobs", key: "cron", label: "Cron Jobs", icon: "fa-clock-o", url: "sites/cron_list.php" },
    { match: "clients", key: "clients", label: "Clients", icon: "fa-users", url: "client/client_list.php" }
  ];

  function text(el) { return (el && el.textContent) ? el.textContent.replace(/\s+/g, " ").trim() : ""; }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined && txt !== null) n.textContent = txt;
    return n;
  }

  /* "6.0 GB" / "492K" / "3.8G" -> bytes. Returns null when unparseable. */
  function parseBytes(s) {
    if (!s) return null;
    var m = String(s).trim().match(/^([\d.,]+)\s*([KMGT]?I?B?)?$/i);
    if (!m) return null;
    var v = parseFloat(m[1].replace(",", "."));
    if (isNaN(v)) return null;
    var u = (m[2] || "").toUpperCase().replace("B", "").replace("I", "");
    var mult = { "": 1, K: 1024, M: 1024 * 1024, G: 1024 * 1024 * 1024, T: 1024 * 1024 * 1024 * 1024 }[u];
    if (mult === undefined) return null;
    return v * mult;
  }

  function formatBytes(b) {
    if (b === null || b === undefined || isNaN(b)) return "";
    var units = ["B", "KB", "MB", "GB", "TB"];
    var i = 0;
    while (b >= 1024 && i < units.length - 1) { b /= 1024; i++; }
    return (b >= 100 ? Math.round(b) : (Math.round(b * 10) / 10)) + " " + units[i];
  }

  function fetchHtml(url, timeoutMs) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, timeoutMs || 8000);
      fetch(url, { credentials: "same-origin" }).then(function (resp) {
        if (done) return;
        var dateHdr = null;
        try { dateHdr = resp.headers.get("Date"); } catch (e) {}
        if (!resp.ok) { clearTimeout(timer); done = true; resolve(null); return; }
        resp.text().then(function (html) {
          if (done) return;
          clearTimeout(timer); done = true;
          var doc = null;
          try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) {}
          resolve(doc ? { doc: doc, date: dateHdr } : null);
        }, function () { if (!done) { clearTimeout(timer); done = true; resolve(null); } });
      }, function () { if (!done) { clearTimeout(timer); done = true; resolve(null); } });
    });
  }

  function siGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function siSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }

  /* ---- Resource strip, from tables already on the dashboard page ---- */
  function readLimitsStrip(pageContent) {
    var cards = {};
    var tables = pageContent.querySelectorAll("table.table");
    var i, j, caption, rows, cells, label, parts, usage, limit, def;
    for (i = 0; i < tables.length; i++) {
      caption = text(tables[i].querySelector("caption"));
      if (!/account limits/i.test(caption)) continue;
      rows = tables[i].querySelectorAll("tbody tr");
      for (j = 0; j < rows.length; j++) {
        cells = rows[j].querySelectorAll("td");
        if (cells.length < 2) continue;
        label = text(cells[0]);
        if (/quota/i.test(label)) continue;
        parts = text(cells[1]).split(/\s+of\s+/i);
        if (parts.length < 2) continue;
        usage = parts[0].trim();
        limit = parts[1].trim();
        if (usage === "" || isNaN(parseInt(usage, 10))) continue;
        for (var k = 0; k < STRIP_MAP.length; k++) {
          def = STRIP_MAP[k];
          if (label.toLowerCase().indexOf(def.match) !== -1) {
            cards[def.key] = { key: def.key, label: def.label, icon: def.icon,
              url: def.url, value: usage,
              sub: limit === "Unlimited" ? "Unlimited" : "/ " + limit };
            break;
          }
        }
      }
    }
    /* Website disk total, from the Quota dashlet footer. Its rows link to
       web_vhost_domain_edit.php, which identifies the table precisely. */
    var editLink = pageContent.querySelector('a[data-load-content*="web_vhost_domain_edit.php"]');
    if (editLink) {
      var table = editLink.closest ? editLink.closest("table") : null;
      var foot = table ? table.querySelector("tfoot") : null;
      if (foot) {
        var ths = foot.querySelectorAll("th");
        if (ths.length >= 2 && text(ths[1])) {
          cards.webdisk = { key: "webdisk", label: "Website Disk", icon: "fa-hdd-o",
            url: null, value: text(ths[1]), sub: "used by websites" };
        }
      }
    }
    return cards;
  }

  function buildStripCard(c) {
    var card = c.url ? el("a", "pp-strip-card") : el("div", "pp-strip-card");
    if (c.url) {
      card.href = "#";
      card.setAttribute("data-load-content", c.url);
    }
    var body = el("span", "pp-strip-body");
    body.appendChild(el("span", "pp-strip-label", c.label));
    var val = el("span", "pp-strip-value", c.value + " ");
    if (c.sub) val.appendChild(el("span", "pp-strip-limit", c.sub));
    body.appendChild(val);
    card.appendChild(body);
    var icon = el("span", "fa " + c.icon + " pp-strip-icon");
    icon.setAttribute("aria-hidden", "true");
    card.appendChild(icon);
    return card;
  }

  /* ---- Server Information panel, from Monitor endpoints ---- */
  function serverInfoState() {
    return { name: null, state: null, os: null, ispconfig: null,
      time: null, disk: null, memory: null };
  }

  function renderServerInfo(panel, info) {
    var rows = [];
    if (info.name) rows.push(["Server", info.name]);
    if (info.state) rows.push(["Status", info.state]);
    if (info.os) rows.push(["Operating System", info.os]);
    if (info.ispconfig) rows.push(["ISPConfig", info.ispconfig]);
    if (info.time) rows.push(["Server Time", info.time]);
    if (info.disk) rows.push(["Disk", info.disk.text, info.disk.pct]);
    if (info.memory) rows.push(["Memory", info.memory.text, info.memory.pct]);
    if (rows.length === 0) { panel.style.display = "none"; return; }
    panel.style.display = "";
    var list = panel.querySelector(".pp-serverinfo-rows");
    list.innerHTML = "";
    rows.forEach(function (r) {
      var row = el("div", "pp-serverinfo-row");
      row.appendChild(el("span", "pp-serverinfo-label", r[0]));
      var val = el("span", "pp-serverinfo-value");
      if (r[0] === "Server" && /_txt|monitor_/i.test(r[1])) {
        var hm = r[1].match(/([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+)/);
        if (hm) r[1] = hm[1];
      }
      if (r[0] === "Status") {
        var badge = el("span", "pp-serverinfo-badge pp-state-" + r[1].toLowerCase(), r[1]);
        val.appendChild(badge);
      } else {
        val.textContent = r[1];
      }
      if (r[2] !== undefined && r[2] !== null) {
        var bar = el("span", "pp-serverinfo-bar");
        var fill = el("span", "pp-serverinfo-fill");
        fill.style.width = Math.min(100, Math.max(0, r[2])) + "%";
        bar.appendChild(fill);
        val.appendChild(bar);
      }
      row.appendChild(val);
      list.appendChild(row);
    });
  }

  function parseSysState(result, info) {
    if (!result || !result.doc) return false;
    var h3 = result.doc.querySelector(".statusDevice h3");
    var txt = text(h3);
    /* "Server: hosting.websiteplaza.net (Ubuntu 26.04.1 LTS (Resolute
       Raccoon)) ISPConfig 3.3.3p2" — note the nested parens in the OS
       version, so the OS is taken greedily up to the last ")" before
       "ISPConfig", and the version is matched separately. */
    /* The Monitor h3 can be the literal untranslated key, e.g.
       "monitor_serverstate_server_txt: hosting.websiteplaza.net
       (Ubuntu ...) ISPConfig 3.3.3p2". Strip any "_txt:" prefix first
       and take ONLY the hostname - never the whole string as the name. */
    var cleanTxt = txt.replace(/^[^:\s]*_txt:\s*/i, "").replace(/^Server:\s*/i, "");
    var nm = cleanTxt.match(/Server:\s*([^\s(]+)/i) ||
      cleanTxt.match(/([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+)/);
    if (nm) info.name = nm[1];
    var vm = txt.match(/ISPConfig\s+([\d.]+p\d+)/i);
    if (vm) info.ispconfig = "ISPConfig " + vm[1];
    var om = txt.match(/\(\s*(.+)\s*\)\s*ISPConfig/i) || txt.match(/\(\s*(.+)\s*\)\s*$/);
    if (om) info.os = om[1];
    /* No hostname found: leave name null (the metrics-dashlet
       fallback may supply it). Never display the raw h3 string. */
    var alertBox = result.doc.querySelector(".alert");
    if (alertBox) {
      if (/\balert-success\b/.test(alertBox.className)) info.state = "OK";
      else if (/\balert-warning\b/.test(alertBox.className)) info.state = "Warning";
      else if (/\balert-danger\b/.test(alertBox.className)) info.state = "Critical";
      else info.state = "Unknown";
    }
    if (result.date) {
      var d = new Date(result.date);
      if (!isNaN(d.getTime())) info.time = d.toLocaleString();
    }
    return !!(info.name || info.os || info.ispconfig);
  }

  function parseDisk(result, info) {
    if (!result || !result.doc) return false;
    var rows = result.doc.querySelectorAll("table.table tbody tr");
    for (var i = 0; i < rows.length; i++) {
      var cells = rows[i].querySelectorAll("td");
      /* Filesystem | Type | Size | Used | Available | Usage% | Mounted */
      if (cells.length < 7) continue;
      if (text(cells[6]) !== "/") continue;
      var size = text(cells[2]), used = text(cells[3]), avail = text(cells[4]);
      var pct = parseFloat(text(cells[5]).replace("%", ""));
      info.disk = { text: used + " used of " + size + " (" + avail + " free)",
        pct: isNaN(pct) ? null : pct };
      return true;
    }
    return false;
  }

  function parseMem(result, info) {
    if (!result || !result.doc) return false;
    var rows = result.doc.querySelectorAll("table.table tbody tr");
    var total = null, avail = null;
    for (var i = 0; i < rows.length; i++) {
      var cells = rows[i].querySelectorAll("td");
      if (cells.length < 2) continue;
      var k = text(cells[0]).replace(":", "");
      if (k === "MemTotal") total = parseBytes(text(cells[1]));
      if (k === "MemAvailable") avail = parseBytes(text(cells[1]));
    }
    if (total === null || avail === null) return false;
    var used = total - avail;
    info.memory = { text: formatBytes(used) + " used of " + formatBytes(total),
      pct: total > 0 ? Math.round(100 * used / total) : null };
    return true;
  }

  /* ---- Build the top area on the dashboard page only ---- */
  function buildTopArea() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    if (pageContent.querySelector(".pp-toparea")) return;
    var modulesList = pageContent.querySelector("ul.modules:not([data-pp-grouped])");
    var h2 = null;
    var heads = pageContent.querySelectorAll("h2");
    for (var i = 0; i < heads.length; i++) {
      if (/available modules/i.test(text(heads[i]))) { h2 = heads[i]; break; }
    }
    if (!modulesList && !h2) return; /* not the dashboard */

    var cards = readLimitsStrip(pageContent);
    var strip = el("div", "pp-resource-strip");
    var cardEls = {};
    function renderStrip() {
      strip.innerHTML = "";
      var shown = 0;
      STRIP_ORDER.forEach(function (key) {
        if (!cards[key]) return;
        if (!cardEls[key]) cardEls[key] = buildStripCard(cards[key]);
        strip.appendChild(cardEls[key]);
        shown++;
      });
      strip.style.display = shown >= 2 ? "" : "none";
    }
    renderStrip();

    var panel = el("div", "pp-serverinfo");
    panel.style.display = "none";
    /* v2.2.4: the panel header is a <button> — click toggles
       .pp-serverinfo-collapsed, persisted as pp-serverinfo-collapsed
       ("1" = collapsed), expanded by default, like the module sections. */
    var head = el("button", "pp-serverinfo-head");
    head.type = "button";
    head.setAttribute("aria-expanded", "true");
    head.appendChild(el("span", "fa fa-info-circle pp-serverinfo-head-icon"));
    head.appendChild(el("span", "pp-serverinfo-head-title", "Server Information"));
    var siChev = el("span", "fa fa-chevron-down pp-serverinfo-chevron");
    siChev.setAttribute("aria-hidden", "true");
    head.appendChild(siChev);
    if (siGet("pp-serverinfo-collapsed") === "1") {
      panel.classList.add("pp-serverinfo-collapsed");
      head.setAttribute("aria-expanded", "false");
    }
    head.addEventListener("click", function () {
      var collapsed = panel.classList.toggle("pp-serverinfo-collapsed");
      head.setAttribute("aria-expanded", String(!collapsed));
      siSet("pp-serverinfo-collapsed", collapsed ? "1" : "0");
    });
    panel.appendChild(head);
    panel.appendChild(el("div", "pp-serverinfo-rows"));

    var info = serverInfoState();
    /* Server name fallback: the metrics dashlet title already carries it,
       e.g. "System metrics (hosting.websiteplaza.net)". */
    var metricH = null;
    var allH3 = pageContent.querySelectorAll("h3");
    for (var j = 0; j < allH3.length; j++) {
      var mm = text(allH3[j]).match(/\(([^)]+)\)/);
      if (mm && /system/i.test(text(allH3[j]))) { metricH = mm[1]; break; }
    }
    if (metricH) info.name = metricH;

    var toparea = el("div", "pp-toparea");
    toparea.appendChild(strip);
    toparea.appendChild(panel);
    if (h2 && h2.parentNode) h2.parentNode.insertBefore(toparea, h2);
    else if (pageContent.firstChild) pageContent.insertBefore(toparea, pageContent.firstChild);
    else pageContent.appendChild(toparea);

    /* Enrich from Monitor endpoints; each failure just omits its rows. */
    fetchHtml("monitor/show_sys_state.php").then(function (r) {
      if (parseSysState(r, info)) renderServerInfo(panel, info);
    });
    fetchHtml("monitor/show_data.php?type=disk_usage").then(function (r) {
      if (parseDisk(r, info)) {
        cards.disk = { key: "disk", label: "Disk", icon: "fa-hdd-o",
          url: "monitor/show_data.php?type=disk_usage",
          value: info.disk.text.split(" used")[0],
          sub: "/ " + info.disk.text.split(" used of ")[1].split(" (")[0] };
        renderStrip();
        renderServerInfo(panel, info);
      }
    });
    fetchHtml("monitor/show_data.php?type=mem_usage").then(function (r) {
      if (parseMem(r, info)) {
        cards.memory = { key: "memory", label: "Memory", icon: "fa-tachometer",
          url: "monitor/show_data.php?type=mem_usage",
          value: info.memory.text.split(" used")[0],
          sub: "/ " + info.memory.text.split(" used of ")[1] };
        renderStrip();
        renderServerInfo(panel, info);
      }
    });
  }

  function initTopArea() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    buildTopArea();
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () { buildTopArea(); });
      observer.observe(pageContent, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTopArea);
  } else {
    initTopArea();
  }
})();

/*
 * v2.2.7 — Loading indicator ("the roller") fix, Dec 5.
 *
 * Stock ISPConfig (themes/plazapanel/assets/javascripts/ispconfig.js,
 * showLoadIndicator/hideLoadIndicator, #ajaxloader) had three defects,
 * proven in real Chrome at 390px and 1280px with the live ispconfig.js:
 *  1. POSITION: it placed the box at #content.offset() + 150px, i.e.
 *     document-relative, not viewport-centred. On a 390px phone the
 *     325x150px white box starts ~177px in and runs off the right edge
 *     (right edge 546px), and the box itself widens the mobile layout
 *     viewport to 546px. After scrolling 600px it sits above the viewport
 *     entirely. On desktop it sits at ~446px, upper third, not centred.
 *  2. LINGERING: hide() only faded the box out when indicatorCompleted
 *     was true (i.e. the fadeIn had finished). A hide landing mid-fadeIn
 *     was a no-op that depended on the fadeIn callback to clean up, and
 *     the spinner is shown for the whole of the slowest of the 3
 *     concurrent dashboard requests with no timeout at all — on a slow
 *     (3G) connection it sits over the previous page's content for
 *     seconds and looks stuck. The show/hide counter itself did NOT
 *     strand in any timing we reproduced (6 sequences, real Chrome),
 *     so the fix makes hide unconditional instead of re-balancing it.
 *  3. SIZE: a 325x150px empty white box for a 32px spinner.
 *
 * v2.2.7 fix (theme layer only — stock ispconfig.js is untouched, and
 * this override is installed here because hybrid.js loads after
 * ispconfig.js in main.tpl.htm, before loadInitContent runs):
 *  - show() keeps the requestsRunning counter exactly as stock (changeTab
 *    blocks tab changes while requestsRunning > 0), but positions nothing:
 *    the box is fixed + centred by CSS, so it can never be off-centre,
 *    overflow the viewport, or sit outside the scrolled viewport.
 *  - hide() is synchronous and unconditional once the counter hits 0:
 *    stop(true, true).hide() — no fadeOut queue, so a hide can never be
 *    missed by a fadeIn still running.
 *  - A 15s failsafe hides the box if the counter says nothing is running
 *    but it is somehow still visible. A genuinely running request keeps
 *    requestsRunning >= 1, so the failsafe never hides a real load.
 *
 * v2.2.8 — DELAY, Dec 5 (user choice: "only show it if a page takes
 * over 400ms"). The spinner is an indicator, not the slowdown: it is
 * shown for the whole of the slowest of the dashboard's 3 concurrent
 * requests (dashboard.php + nav.php?nav=side + nav.php?nav=top, no
 * timeout on any $.ajax call), so on a slow connection it outlives the
 * visible page and looks like the thing slowing the system down.
 *  - show() still increments the counter immediately (changeTab
 *    semantics unchanged), but the box is only displayed after a
 *    400ms timer fires AND requests are still running. A fast load
 *    hides before the timer fires, the timer is cancelled, and the
 *    spinner never appears at all — no flash on fast navigation.
 *  - hide() cancels the pending timer as well as hiding a visible box,
 *    so no timer can ever fire after its load finished.
 *  - _ppLoaderVisible tracks whether the box was actually shown, so a
 *    hide on a fast (never-shown) load is a pure counter/timer cleanup.
 *  - Rapid re-navigation: a new show() while a timer is pending just
 *    bumps the counter (the one pending timer still fires on time);
 *    a show() after a hide() arms a fresh timer. A hide() mid-fadeIn
 *    still hides synchronously, and the fadeIn callback re-checks the
 *    counter before doing anything.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.ISPConfig || !window.jQuery) return;

  var FAILSAFE_MS = 15000;
  var SHOW_DELAY_MS = 400;

  function loaderEl() { return window.jQuery("#ajaxloader"); }

  function armFailsafe() {
    window.clearTimeout(ISPConfig._ppLoaderFailsafe);
    ISPConfig._ppLoaderFailsafe = window.setTimeout(function () {
      if (ISPConfig.requestsRunning < 1) ISPConfig.hideLoadIndicator();
    }, FAILSAFE_MS);
  }

  function showNow() {
    ISPConfig._ppLoaderShowTimer = null;
    if (ISPConfig.requestsRunning < 1) return; /* load already finished */
    var indicator = loaderEl();
    if (indicator.length < 1) {
      indicator = window.jQuery('<div id="ajaxloader" style="display: none;">Loading&hellip;</div>');
      indicator.appendTo("body");
    }
    if (!indicator.text()) indicator.html("Loading&hellip;");
    ISPConfig.indicatorCompleted = false;
    ISPConfig._ppLoaderVisible = true;
    indicator.stop(true, true).fadeIn("fast", function () {
      ISPConfig.indicatorCompleted = true;
      if (ISPConfig.requestsRunning < 1) ISPConfig.hideLoadIndicator();
    });
    armFailsafe();
  }

  ISPConfig.showLoadIndicator = function () {
    document.body.style.cursor = "wait";
    if (ISPConfig.options.useLoadIndicator !== true) return;
    ISPConfig.requestsRunning += 1;
    if (ISPConfig.requestsRunning > 1) return; /* timer pending or spinner visible */
    /* Delay: only show the box if the load is still running after 400ms. */
    ISPConfig._ppLoaderShowTimer = window.setTimeout(showNow, SHOW_DELAY_MS);
  };

  ISPConfig.hideLoadIndicator = function () {
    document.body.style.cursor = "";
    ISPConfig.requestsRunning -= 1;
    if (ISPConfig.requestsRunning > 0) return;
    ISPConfig.requestsRunning = 0;
    window.clearTimeout(ISPConfig._ppLoaderShowTimer);
    ISPConfig._ppLoaderShowTimer = null;
    window.clearTimeout(ISPConfig._ppLoaderFailsafe);
    if (!ISPConfig._ppLoaderVisible) return; /* fast load: never shown */
    ISPConfig._ppLoaderVisible = false;
    var indicator = loaderEl();
    if (indicator.length < 1) return;
    indicator.stop(true, true).hide();
  };
})();

/*
 * PlazaPanel 2.2.9 — Sparse-content treatment + empty section labels.
 *
 * Problem: confirm/notice pages (login-as, delete confirms) render two
 * lines of text inside the full-width #pageContent white card, which has
 * a 400px min-height floor (bundle/shell CSS) — a vast, mostly empty card.
 * CSS alone cannot tell a sparse page from a dense one, so this pass
 * measures the rendered content and adds .pp-sparse (see the 2.2.9 CSS
 * section: constrained 640px centred card, no min-height floor).
 *
 * A page is "sparse" only when ALL of these hold:
 *   - no table, .panel, .content-tab-wrapper, ul.modules, canvas, iframe
 *     (lists, forms, dashboard, monitor charts, file manager all excluded)
 *   - no visible text/select/textarea input (only buttons, checkboxes,
 *     radios and hidden inputs may be present)
 *   - rendered content height <= 320px and visible text <= 800 chars
 * Anything else keeps the full-width card untouched.
 *
 * Also in this pass, while we are here:
 *   - leading <br> / blank text nodes at the top of a sparse page are
 *     removed (login_as.php echoes four <br> before its text, ~72px of
 *     blank space). Only on sparse pages, never on dense ones.
 *   - p.fieldset-legend elements whose text is empty or whitespace-only
 *     are hidden (some templates render an empty legend; the 2.2.9 CSS
 *     restores the visible ones, and :empty alone misses whitespace).
 * Idempotent: re-running on the same content is a no-op, so the
 * MutationObserver (same pattern as the dashboard grouping above) cannot
 * loop. No AJAX, no POST, no stock behaviour change.
 */
(function () {
  var SPARSE_MAX_HEIGHT = 320;
  var SPARSE_MAX_TEXT = 800;

  function visibleText(el) {
    return (el && el.textContent ? el.textContent : "").replace(/\s+/g, " ").trim();
  }

  function isSparse(pageContent) {
    /* Dense content: never a sparse card. */
    if (pageContent.querySelector("table, .panel, .content-tab-wrapper, ul.modules, canvas, iframe")) return false;
    var inputs = pageContent.querySelectorAll("input, select, textarea");
    for (var i = 0; i < inputs.length; i++) {
      var t = (inputs[i].type || "").toLowerCase();
      var tag = inputs[i].tagName.toLowerCase();
      if (tag === "select" || tag === "textarea") return false;
      if (tag === "input" && t !== "hidden" && t !== "checkbox" && t !== "radio" && t !== "button" && t !== "submit") return false;
    }
    if (visibleText(pageContent).length > SPARSE_MAX_TEXT) return false;
    var cs = window.getComputedStyle(pageContent);
    var contentHeight = pageContent.scrollHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return contentHeight <= SPARSE_MAX_HEIGHT;
  }

  function stripLeadingBreaks(pageContent) {
    var node = pageContent.firstChild;
    while (node) {
      var next = node.nextSibling;
      if (node.nodeName === "BR") { pageContent.removeChild(node); }
      else if (node.nodeType === 3 && !/\S/.test(node.nodeValue)) { pageContent.removeChild(node); }
      else { break; }
      node = next;
    }
  }

  function hideEmptyLegends(pageContent) {
    var legends = pageContent.querySelectorAll("p.fieldset-legend");
    for (var i = 0; i < legends.length; i++) {
      if (visibleText(legends[i]).length === 0) legends[i].style.display = "none";
    }
  }

  function applySparseTreatment() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    hideEmptyLegends(pageContent);
    var sparse = isSparse(pageContent);
    if (sparse) stripLeadingBreaks(pageContent);
    /* Re-check after stripping: removing the <br>s only shrinks content,
       so a page that was sparse stays sparse. */
    if (sparse) pageContent.classList.add("pp-sparse");
    else pageContent.classList.remove("pp-sparse");
  }

  function initSparseTreatment() {
    var pageContent = document.getElementById("pageContent");
    if (!pageContent) return;
    applySparseTreatment();
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () { applySparseTreatment(); });
      observer.observe(pageContent, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSparseTreatment);
  } else {
    initSparseTreatment();
  }
})();

/*
 * PlazaPanel 2.2.10 — "More" overflow menu for the top-bar main nav.
 *
 * Why JS, not just CSS: the admin top nav is 9 module pills needing
 * ~905px at full size, but after the mid-width compression the slot
 * only has ~570px at 1280px and ~380px at 1024px (viewport minus the
 * 240px sidebar, logo group and header actions). No amount of
 * shrinking keeps 9 labelled pills in that space, and a horizontally
 * scrolling nav hides modules without any affordance. So the script
 * measures the row and moves overflowing links — last first, never
 * the active module — into a "More" dropdown until the row fits, and
 * moves them back when space returns (resize, sidebar collapse).
 * The menu is appended to <body> and position:fixed (placed from the
 * button's rect) so no ancestor overflow can clip it. ISPConfig binds
 * data-capp / data-load-content clicks at document level, so links
 * moved into the menu keep working exactly as they do in the bar.
 * On mobile (<=991px) the topnav lives in the drawer, which shows
 * the full vertical list: the links are restored and the More
 * control is removed. Without JS the slot keeps overflow-x:auto, so
 * the menu degrades to a scrollable row instead of breaking.
 *
 * The active module is never moved into the menu, so the current
 * section is always visible in the bar itself.
 */
(function () {
  "use strict";

  var MQ = "(max-width: 991px)";
  var moreWrap = null;
  var moreBtn = null;
  var moreMenu = null;
  var resizeTimer = null;
  var applying = false;
  /* Canonical module order (the nav's DOM order when whole). The
     active link never moves, so a naive restore (menu links back
     before the More control, in menu order) would leave the active
     link ahead of links that precede it — e.g. Dashboard, Sites,
     Client after a mobile round-trip. Restoring in navOrder keeps
     the bar order stable across resizes and drawer round-trips. */
  var navOrder = null;

  function isDesktop() {
    return !window.matchMedia(MQ).matches;
  }
  function getTopnav() {
    return document.getElementById("topnav-container");
  }
  function getDesktopSlot() {
    return document.getElementById("pp-topnav-desktop-slot");
  }
  function getNav() {
    var topnav = getTopnav();
    return topnav ? topnav.querySelector("#main-navigation") : null;
  }
  function getToggle() {
    return document.getElementById("pp-sidebar-toggle");
  }

  function closeMenu(refocus) {
    if (!moreMenu || moreMenu.hasAttribute("hidden")) return;
    moreMenu.setAttribute("hidden", "");
    if (moreBtn) moreBtn.setAttribute("aria-expanded", "false");
    if (refocus && moreBtn) moreBtn.focus();
  }

  function placeMenu() {
    if (!moreBtn || !moreMenu) return;
    var r = moreBtn.getBoundingClientRect();
    var menuW = moreMenu.offsetWidth || 210;
    var menuH = moreMenu.offsetHeight || 200;
    var left = r.left;
    if (left + menuW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - 12 - menuW);
    }
    var top = r.bottom + 6;
    if (top + menuH > window.innerHeight - 12) {
      top = Math.max(12, r.top - 6 - menuH);
    }
    moreMenu.style.left = Math.round(left) + "px";
    moreMenu.style.top = Math.round(top) + "px";
  }

  function toggleMenu() {
    if (!moreMenu || !moreBtn) return;
    if (moreMenu.hasAttribute("hidden")) {
      moreMenu.removeAttribute("hidden");
      moreBtn.setAttribute("aria-expanded", "true");
      placeMenu();
    } else {
      closeMenu(false);
    }
  }

  function buildMore(nav) {
    if (moreWrap && moreWrap.parentElement === nav && moreBtn && moreMenu && moreMenu.parentElement) return;
    /* The nav was refilled (or this is the first run): rebuild the
       control. Stale menu links belong to the old nav and are dropped;
       the fresh nav carries fresh links. */
    if (moreWrap && moreWrap.parentElement) moreWrap.parentElement.removeChild(moreWrap);
    if (moreMenu) {
      while (moreMenu.firstChild) moreMenu.removeChild(moreMenu.firstChild);
    } else {
      moreMenu = document.createElement("div");
      moreMenu.className = "pp-more-menu";
      moreMenu.setAttribute("hidden", "");
      moreMenu.addEventListener("click", function (event) {
        if (event.target.closest("a")) closeMenu(false);
      });
      document.body.appendChild(moreMenu);
    }
    moreWrap = document.createElement("div");
    moreWrap.className = "pp-more-wrap pp-more-hidden";
    moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "pp-more-btn";
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.setAttribute("aria-haspopup", "true");
    moreBtn.innerHTML = '<span>More</span><span class="pp-more-chevron" aria-hidden="true">&#9662;</span>';
    moreBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleMenu();
    });
    moreWrap.appendChild(moreBtn);
    nav.appendChild(moreWrap);
    /* Capture the canonical order now, while the nav is whole (the
       menu is empty at this point: first run, after a refill, or
       after a mobile teardown that restored the links). */
    if (!moreMenu || moreMenu.children.length === 0) {
      navOrder = Array.prototype.slice.call(nav.querySelectorAll(":scope > a"));
    }
  }

  function setMoreVisible(visible) {
    if (!moreWrap) return;
    moreWrap.classList.toggle("pp-more-hidden", !visible);
    if (!visible) closeMenu(false);
  }

  /* Move every overflowed link back into the nav, in canonical
     (navOrder) order — not just menu order, which would strand the
     never-moved active link ahead of its predecessors. Stale nodes
     (from a refilled nav) are skipped; any link not in navOrder is
     appended before the control as a fallback. */
  function restoreAllLinks(nav) {
    if (!moreMenu || !moreWrap) return;
    var i, el;
    if (navOrder) {
      for (i = 0; i < navOrder.length; i++) {
        el = navOrder[i];
        if (el.parentElement === nav || el.parentElement === moreMenu) {
          nav.insertBefore(el, moreWrap);
        }
      }
    }
    while (moreMenu.firstChild) {
      nav.insertBefore(moreMenu.firstChild, moreWrap);
    }
  }

  /* Remove the More control. When restore is true (mobile/drawer
     path) the overflowed links belong to the CURRENT nav and go back
     into it, in order, before the control is removed — dropping them
     would lose modules from the drawer. When restore is false (the
     nav was refilled: the observer path) the menu holds STALE links
     from the old nav, which the fresh nav already replaces, so they
     are dropped instead. */
  function teardownMore(restore) {
    var nav = getNav();
    if (restore && nav) restoreAllLinks(nav);
    if (moreWrap && moreWrap.parentElement) moreWrap.parentElement.removeChild(moreWrap);
    moreWrap = null;
    moreBtn = null;
    if (moreMenu) {
      while (moreMenu.firstChild) moreMenu.removeChild(moreMenu.firstChild);
      moreMenu.setAttribute("hidden", "");
    }
    if (!restore) navOrder = null; /* refill: the order snapshot is stale */
  }

  function applyOverflow() {
    if (applying) return;
    var nav = getNav();
    var topnav = getTopnav();
    var slot = getDesktopSlot();
    if (!nav || !topnav || !slot) return;
    /* Mobile / drawer: the full list shows vertically; no More menu.
       Restore the overflowed links into the nav first. */
    if (!isDesktop() || topnav.parentElement !== slot) {
      teardownMore(true);
      return;
    }
    applying = true;
    try {
      buildMore(nav);
      closeMenu(false);
      restoreAllLinks(nav);
      /* Measure the nav's content width against the SLOT's visible
         width: horizontal-nav.css sizes the nav with width:max-content
         (see the CSS override above), so nav.clientWidth equals its
         content width and can never report overflow — the slot is the
         element that is actually constrained. */
      var avail = slot.clientWidth;
      if (nav.scrollWidth <= avail) {
        setMoreVisible(false);
        return;
      }
      setMoreVisible(true);
      var guard = 0;
      while (nav.scrollWidth > avail && guard++ < 50) {
        var links = Array.prototype.slice.call(nav.querySelectorAll(":scope > a"));
        var moved = false;
        var i;
        for (i = links.length - 1; i >= 0; i--) {
          if (links[i].classList.contains("active")) continue;
          /* Insert at the front of the menu so it stays in original
             order as links are moved last-first. */
          moreMenu.insertBefore(links[i], moreMenu.firstChild);
          moved = true;
          break;
        }
        if (!moved) break; /* only the active link + More remain */
      }
      setMoreVisible(moreMenu.children.length > 0);
      /* If it still overflows (only active + More visible), the slot's
         overflow-x:auto is the backstop — nothing is lost. */
    } finally {
      applying = false;
    }
  }

  function initMoreMenu() {
    var topnav = getTopnav();
    if (!topnav) return; /* logged out: no top nav in the DOM */

    applyOverflow();

    /* ISPConfig fills #topnav-container via AJAX after this script
       runs; the fill replaces #main-navigation, so watch the
       container itself (subtree:false — our own moves inside the nav
       must not re-trigger). */
    if (window.MutationObserver) {
      var topnavObserver = new MutationObserver(function () {
        teardownMore(false);
        applyOverflow();
      });
      topnavObserver.observe(topnav, { childList: true, subtree: false });
    }

    var debounce = function () {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        closeMenu(false);
        applyOverflow();
      }, 120);
    };
    window.addEventListener("resize", debounce);
    if (window.matchMedia(MQ).addEventListener) {
      window.matchMedia(MQ).addEventListener("change", function () {
        closeMenu(false);
        applyOverflow();
      });
    } else if (window.matchMedia(MQ).addListener) {
      window.matchMedia(MQ).addListener(function () {
        closeMenu(false);
        applyOverflow();
      });
    }
    /* Sidebar collapse changes the bar width. */
    var toggle = getToggle();
    if (toggle) {
      toggle.addEventListener("click", function () {
        window.setTimeout(function () { applyOverflow(); }, 60);
      });
    }
    /* Icon font load changes pill widths; re-measure once it arrives. */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { applyOverflow(); });
    }
    window.addEventListener("load", function () { applyOverflow(); });
    /* A scroll would leave the fixed menu behind its button. */
    window.addEventListener("scroll", function () { closeMenu(false); }, true);
    document.addEventListener("click", function (event) {
      if (!moreMenu || moreMenu.hasAttribute("hidden")) return;
      if (moreBtn && moreBtn.contains(event.target)) return;
      if (moreMenu.contains(event.target)) return;
      closeMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMenu(true);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMoreMenu);
  } else {
    initMoreMenu();
  }
})();

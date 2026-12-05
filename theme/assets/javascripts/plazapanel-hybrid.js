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
      if (sidebar) sidebar.setAttribute("aria-hidden", String(!value && mq.matches));
    }

    function setCollapsed(collapsed) {
      document.body.classList.toggle("pp-sidebar-collapsed", Boolean(collapsed));
      if (collapseBtn) collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      try { localStorage.setItem("pp-sidebar-collapsed", collapsed ? "1" : "0"); } catch (e) {}
    }

    /* ---- Latest News: collapsed by default ---- */
    function setupNewsToggle() {
      if (!sidebar) return;
      var headers = sidebar.querySelectorAll(":scope > header");
      var newsHeader = null;
      var i;
      for (i = 0; i < headers.length; i++) {
        if (/latest news/i.test(headers[i].textContent || "")) {
          newsHeader = headers[i];
          break;
        }
      }
      if (!newsHeader) {
        /* No news section in the current module: clear news state so
           submenu headers are never hidden by the news CSS. */
        sidebar.classList.remove("pp-news-present", "pp-news-collapsed");
        return;
      }
      sidebar.classList.add("pp-news-present");
      if (sidebar.querySelector(".pp-news-toggle")) {
        if (!sidebar.classList.contains("pp-news-collapsed") &&
            !sidebar.classList.contains("pp-news-expanded")) {
          sidebar.classList.add("pp-news-collapsed");
        }
        return;
      }
      sidebar.classList.add("pp-news-collapsed");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pp-news-toggle";
      btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = '<span>Latest News</span><span class="pp-news-chevron" aria-hidden="true">&#9656;</span>';
      btn.addEventListener("click", function () {
        var collapsed = sidebar.classList.toggle("pp-news-collapsed");
        btn.setAttribute("aria-expanded", String(!collapsed));
      });
      newsHeader.parentNode.insertBefore(btn, newsHeader);
    }

    /* Re-apply the news toggle whenever ISPConfig replaces #sidebar
       content (module change reloads nav.php?nav=side). The duplicate
       guard in setupNewsToggle prevents re-inserting the button. */
    if (sidebar && window.MutationObserver) {
      var sidebarObserver = new MutationObserver(function () {
        setupNewsToggle();
      });
      sidebarObserver.observe(sidebar, { childList: true, subtree: false });
    }

    /* Restore collapsed state (desktop only). */
    try {
      if (localStorage.getItem("pp-sidebar-collapsed") === "1" && !mq.matches) {
        setCollapsed(true);
      }
    } catch (e) {}

    relocateTopNav();
    setupNewsToggle();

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
      if (mq.matches) document.body.classList.remove("pp-sidebar-collapsed");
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
        { label: "Databases", url: "sites/database_list.php", icon: "fa-database" },
        { label: "Shell Users", url: "sites/shell_user_list.php", icon: "fa-terminal" },
        { label: "Cron Jobs", url: "sites/cron_list.php", icon: "fa-clock-o" }
      ]
    },
    email: {
      title: "Email", icon: "fa-envelope", modules: ["mail"],
      quick: [
        { label: "Domains", url: "mail/mail_domain_list.php", icon: "fa-at" },
        { label: "Mailboxes", url: "mail/mail_user_list.php", icon: "fa-inbox" },
        { label: "Aliases", url: "mail/mail_alias_list.php", icon: "fa-share" },
        { label: "Forwards", url: "mail/mail_forward_list.php", icon: "fa-arrow-right" },
        { label: "Spamfilter", url: "mail/spamfilter_policy_list.php", icon: "fa-shield" }
      ]
    },
    dns: {
      title: "DNS", icon: "fa-sitemap", modules: ["dns"],
      quick: [
        { label: "DNS Zones", url: "dns/dns_soa_list.php", icon: "fa-sitemap" },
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
        { label: "Folders", url: "sites/web_folder_list.php", icon: "fa-folder" }
      ]
    },
    system: {
      title: "System & Monitoring", icon: "fa-server", modules: ["monitor", "admin"],
      quick: [
        { label: "Overview", url: "monitor/show_sys_state.php?state=system", icon: "fa-dashboard" },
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

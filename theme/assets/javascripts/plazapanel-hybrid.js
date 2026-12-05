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

/*
 * PlazaPanel 1.0 — Hybrid layout behaviour.
 * Supersedes plazapanel-drawer.js (kept on disk, not loaded in hybrid layout).
 * The sidebar is a fixed <aside id="pp-sidebar"> in main.tpl.htm holding
 * #topnav-container and #sidebar, which ISPConfig fills by AJAX by ID.
 * This script only toggles classes — it never moves DOM nodes, so the
 * ISPConfig AJAX navigation keeps working.
 */
(function () {
  "use strict";

  function init() {
    var toggle = document.getElementById("pp-mobile-toggle");
    var overlay = document.getElementById("pp-mobile-overlay");
    var sidebar = document.getElementById("pp-sidebar");
    var collapseBtn = document.getElementById("pp-sidebar-toggle");

    /* Logged out: no sidebar, nothing to do. */
    if (!sidebar) return;

    var mq = window.matchMedia("(max-width: 991px)");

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

    /* Restore collapsed state (desktop only). */
    try {
      if (localStorage.getItem("pp-sidebar-collapsed") === "1" && !mq.matches) {
        setCollapsed(true);
      }
    } catch (e) {}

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

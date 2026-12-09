// site.js — 导航、搜索、深浅色，全部在页面加载后接管。
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  // ---------- 导航 ----------
  function initNav() {
    var btn = document.getElementById("navbar-btn");
    var links = document.getElementById("target");
    if (!btn || !links) return;
    btn.addEventListener("click", function () {
      var open = links.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // ---------- 深浅色 ----------
  function initTheme() {
    var btn = document.getElementById("lightDarkMode");
    if (!btn) return;

    function isDark() {
      return document.documentElement.classList.contains("dark");
    }

    function syncComments(dark) {
      var frame = document.querySelector("iframe.utterances-frame");
      if (!frame || !frame.src) return;
      try {
        var url = new URL(frame.src);
        url.searchParams.set("theme", dark ? "github-dark" : "github-light");
        frame.src = url.toString();
      } catch (e) {}
    }

    function applyMode(mode) {
      if (typeof window.switchMode === "function") {
        window.switchMode(mode);
      } else if (mode === "Dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      syncComments(mode === "Dark");
      try {
        localStorage.setItem("lightDarkMode", mode);
      } catch (e) {}
    }

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      applyMode(isDark() ? "Light" : "Dark");
    });
  }

  // ---------- 搜索 ----------
  function initSearch() {
    var search = document.getElementById("search");
    if (!search) return;

    var tries = 0;
    (function mountSearch() {
      if (typeof window.PagefindUI === "function") {
        new window.PagefindUI({
          element: "#search",
          showSubResults: false,
          pageSize: 3,
          showImages: false,
          bundlePath: "/posts/pagefind/",
          baseUrl: "/",
          showEmptyFilters: false,
          styles: false,
          translations: {
            placeholder: "搜索文章",
            clear_search: "清除",
            load_more: "加载更多",
            search_label: "搜索本站",
            zero_results: "没有找到相关文章",
          },
        });
        return;
      }
      if (++tries < 40) setTimeout(mountSearch, 100);
    })();

    var LOCK = "data-pf-autoloading";
    var THRESHOLD = 120;
    var scheduled = false;

    function getDrawer() {
      return search.querySelector(".pagefind-ui__drawer");
    }

    function loadMoreIfNeeded() {
      var drawer = getDrawer();
      if (!drawer || drawer.getAttribute(LOCK) === "1") return;

      var remain = drawer.scrollHeight - drawer.scrollTop - drawer.clientHeight;
      if (remain > THRESHOLD) return;

      var btn = drawer.querySelector(".pagefind-ui__button");
      if (!btn || btn.disabled) return;

      var before = drawer.querySelectorAll(".pagefind-ui__result").length;
      drawer.setAttribute(LOCK, "1");
      btn.click();

      var started = Date.now();
      (function waitForResults() {
        if (!document.body.contains(drawer)) return;
        var now = drawer.querySelectorAll(".pagefind-ui__result").length;
        var changed = now !== before;
        if (!changed && Date.now() - started < 2000) {
          window.requestAnimationFrame(waitForResults);
          return;
        }
        drawer.removeAttribute(LOCK);
        if (changed) loadMoreIfNeeded();
      })();
    }

    function scheduleCheck() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(function () {
        scheduled = false;
        loadMoreIfNeeded();
        var drawer = getDrawer();
        if (!drawer) return;
        var hasContent = !!(drawer.querySelector(".pagefind-ui__result, .pagefind-ui__message"));
        drawer.classList.toggle("pf-open", hasContent);
      });
    }

    new MutationObserver(scheduleCheck).observe(search, {
      childList: true,
      subtree: true,
    });

    document.addEventListener(
      "scroll",
      function (e) {
        var t = e.target;
        if (t && t.classList && t.classList.contains("pagefind-ui__drawer")) {
          scheduleCheck();
        }
      },
      true
    );

    document.addEventListener(
      "wheel",
      function (e) {
        var drawer = getDrawer();
        if (!drawer) return;
        if (drawer.classList.contains("pf-collapsed")) return;
        if (window.getComputedStyle(drawer).display === "none") return;
        if (!search.contains(e.target)) return;

        var maxScroll = drawer.scrollHeight - drawer.clientHeight;
        var canScroll = maxScroll > 1;
        var atBottom = drawer.scrollTop >= maxScroll - 2;
        var atTop = drawer.scrollTop <= 2;
        var goingDown = e.deltaY > 0;
        var btn = drawer.querySelector(".pagefind-ui__button");

        if (drawer.contains(e.target)) {
          if (canScroll) {
            if ((goingDown && atBottom) || (!goingDown && atTop)) {
              e.preventDefault();
              scheduleCheck();
            }
          } else if (btn) {
            e.preventDefault();
            scheduleCheck();
          }
          return;
        }

        if (canScroll) {
          e.preventDefault();
          var delta = e.deltaY;
          if (e.deltaMode === 1) delta *= 16;
          else if (e.deltaMode === 2) delta *= drawer.clientHeight;
          drawer.scrollTop += delta;
          scheduleCheck();
        } else if (btn) {
          e.preventDefault();
          scheduleCheck();
        }
      },
      { passive: false, capture: true }
    );

    document.addEventListener(
      "click",
      function (e) {
        if (search.contains(e.target)) return;
        var drawer = getDrawer();
        if (drawer) drawer.classList.add("pf-collapsed");
      },
      true
    );

    search.addEventListener("focusin", function (e) {
      if (e.target && e.target.tagName === "INPUT" && e.target.value) {
        var drawer = getDrawer();
        if (drawer) drawer.classList.remove("pf-collapsed");
      }
    });
    search.addEventListener("input", function (e) {
      var drawer = getDrawer();
      var tools = search.closest(".site-nav__tools");
      if (tools) tools.classList.toggle("has-query", !!(e.target && e.target.value));
      if (!drawer) return;
      if (e.target && e.target.value) drawer.classList.remove("pf-collapsed");
      else drawer.classList.add("pf-collapsed");
    });

    document.addEventListener("keydown", function (e) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (e.key !== "k" && e.key !== "K") return;
      var input = search.querySelector(".pagefind-ui__search-input");
      if (!input) return;
      e.preventDefault();
      input.focus();
      input.select();
    });
  }

  // ---------- 首页本地时间（固定 UTC+8） ----------
  function initClock() {
    var el = document.getElementById("local-time");
    if (!el) return;
    var fmt = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    function tick() {
      var now = new Date();
      el.textContent = fmt.format(now);
      el.setAttribute("datetime", now.toISOString());
    }
    tick();
    setInterval(tick, 15000);
  }

  function initHighlight() {
    // highlight.js 由主题 head 以 defer 引入；CDN 失败时静默跳过。
    if (!window.hljs) return;
    try {
      window.hljs.highlightAll();
    } catch (e) {}
  }

  ready(function () {
    initNav();
    initTheme();
    initClock();
    initHighlight();
    initSearch();
  });
})();

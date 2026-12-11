(function () {
  "use strict";

  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        document.body.classList.remove("nav-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  var drops = [].slice.call(document.querySelectorAll("nav .drop"));
  var desktopNav = window.matchMedia("(min-width: 1025px)");
  function closeDrop(drop) { drop.removeAttribute("open"); }
  function closeDrops(except) {
    drops.forEach(function (drop) {
      if (drop !== except) closeDrop(drop);
    });
  }
  drops.forEach(function (drop) {
    var timer;
    drop.addEventListener("mouseenter", function () {
      clearTimeout(timer);
      if (desktopNav.matches) closeDrops(drop);
    });
    drop.addEventListener("mouseleave", function () {
      if (!desktopNav.matches) return;
      clearTimeout(timer);
      timer = setTimeout(function () { closeDrop(drop); }, 160);
    });
    drop.addEventListener("focusout", function (e) {
      if (!drop.contains(e.relatedTarget)) {
        clearTimeout(timer);
        timer = setTimeout(function () { closeDrop(drop); }, 160);
      }
    });
    drop.addEventListener("toggle", function () {
      if (drop.open && desktopNav.matches) closeDrops(drop);
    });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest("nav .drop")) closeDrops(null);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeDrops(null);
  });

  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      themeBtn.setAttribute("aria-label", next === "dark" ? "Включить светлую тему" : "Включить тёмную тему");
      try { localStorage.setItem("theme", next); } catch (err) {}
    });
  }

  var topBtn = document.getElementById("to-top");
  if (topBtn) {
    topBtn.hidden = true;
    window.addEventListener("scroll", function () {
      topBtn.hidden = window.scrollY < 500;
    }, { passive: true });
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  var tocLinks = [].slice.call(document.querySelectorAll(".toc a"));
  var heads = [].slice.call(document.querySelectorAll(".prose h2, .prose h3"));
  if (tocLinks.length && heads.length && "IntersectionObserver" in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute("href")] = a; });
    var current = null;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = byId["#" + en.target.id];
        if (!a || a === current) return;
        if (current) current.classList.remove("is-active");
        a.classList.add("is-active");
        current = a;
      });
    }, { rootMargin: "0px 0px -65% 0px", threshold: 0.1 });
    heads.forEach(function (h) { obs.observe(h); });
  }

  document.querySelectorAll("[data-filters]").forEach(function (box) {
    var buttons = [].slice.call(box.querySelectorAll("button"));
    var cards = [].slice.call(box.parentElement.querySelectorAll("[data-tags]"));
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        var tag = btn.getAttribute("data-tag");
        cards.forEach(function (card) {
          var tags = (card.getAttribute("data-tags") || "").split(/\s+/);
          card.hidden = tag !== "all" && tags.indexOf(tag) === -1;
        });
      });
    });
  });

  document.querySelectorAll("[data-calc]").forEach(function (box) {
    var days = box.querySelector("[data-days]");
    var level = box.querySelector("[data-level]");
    var rate = box.querySelector("[data-rate]");
    var out = box.querySelector("[data-out]");
    function paint() {
      var d = Math.max(1, Math.min(30, Number(days.value) || 1));
      var r = Math.max(0, Number(rate.value) || 0);
      var low = level.value === "comf" ? 120 : 60;
      var high = level.value === "comf" ? 180 : 80;
      var eur = Math.round(d * low) + "–" + Math.round(d * high) + " €";
      var rub = r ? " (" + Math.round(d * low * r).toLocaleString("ru-RU") + "–" + Math.round(d * high * r).toLocaleString("ru-RU") + " ₽)" : "";
      out.textContent = eur + rub + " без жилья и перелёта";
    }
    [days, level, rate].forEach(function (el) { el.addEventListener("input", paint); });
    paint();
  });

  document.querySelectorAll("[data-check]").forEach(function (box) {
    var key = "p1-check-" + box.getAttribute("data-check");
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (err) { saved = {}; }
    box.querySelectorAll("input[type=checkbox]").forEach(function (inp) {
      if (saved[inp.value]) inp.checked = true;
      inp.addEventListener("change", function () {
        saved[inp.value] = inp.checked;
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) {}
      });
    });
  });

  var dialog = document.getElementById("search");
  var openBtn = document.getElementById("open-search");
  var q = document.getElementById("q");
  var results = document.getElementById("search-results");
  var index = null;

  function loadIndex() {
    if (index) return Promise.resolve(index);
    return fetch("/search-index.json").then(function (r) { return r.json(); }).then(function (data) {
      index = data;
      return data;
    });
  }

  function runSearch(term) {
    var needle = term.trim().toLowerCase();
    results.innerHTML = "";
    if (needle.length < 2) return;
    loadIndex().then(function (items) {
      var found = items.filter(function (item) {
        return (item.title + " " + item.h1 + " " + item.description + " " + item.text).toLowerCase().indexOf(needle) !== -1;
      }).slice(0, 8);
      results.textContent = "";
      if (!found.length) {
        var empty = document.createElement("li");
        empty.textContent = "Ничего не нашлось. Попробуйте другое слово или откройте карту сайта.";
        results.appendChild(empty);
        return;
      }
      found.forEach(function (item) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = item.url;
        a.textContent = item.title;
        var small = document.createElement("small");
        small.textContent = item.description;
        a.appendChild(small);
        li.appendChild(a);
        results.appendChild(li);
      });
    }).catch(function () {
      results.textContent = "";
      var fail = document.createElement("li");
      fail.textContent = "Поиск сейчас недоступен. Откройте карту сайта.";
      results.appendChild(fail);
    });
  }

  if (dialog && openBtn && q) {
    var form = dialog.querySelector("form");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); });
    var closeBtn = document.getElementById("close-search");
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
    openBtn.addEventListener("click", function () {
      if (typeof dialog.showModal === "function") dialog.showModal();
      q.focus();
    });
    q.addEventListener("input", function () { runSearch(q.value); });
    var params = new URLSearchParams(location.search);
    if (params.get("q") && document.body.dataset.home === "1") {
      if (typeof dialog.showModal === "function") dialog.showModal();
      q.value = params.get("q");
      runSearch(q.value);
    }
  }
})();

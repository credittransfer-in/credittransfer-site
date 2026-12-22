/* Motion layer for universitycredittransfer.in.

   Three things only: a header that lifts once you scroll, sections that fade
   up as they come into view, and the process rail drawing itself in. No
   dependencies, no layout reads on scroll, nothing that delays content, and
   it steps aside completely for prefers-reduced-motion. With JS off the page
   is fully visible: the .reveal class is added here, never in the HTML. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- sticky header state ---- */
  var header = document.querySelector(".site-header");
  if (header) {
    var queued = false;
    var sync = function () {
      header.classList.toggle("is-stuck", window.scrollY > 8);
      queued = false;
    };
    window.addEventListener("scroll", function () {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(sync);
    }, { passive: true });
    sync();
  }

  if (reduce || !("IntersectionObserver" in window)) return;

  /* ---- the process rail: one line, drawn when the strip arrives ---- */
  var rails = document.querySelectorAll(".timeline");
  if (rails.length) {
    var railObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        railObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.25 });
    Array.prototype.forEach.call(rails, function (el) { railObserver.observe(el); });
  }

  /* ---- scroll reveal ---- */
  var groups = [
    [".section__head", 0],
    [".card", 55],
    [".callout", 0],
    [".steps > li", 45],
    [".mini-steps > li", 60],
    [".who__list > li", 40],
    [".band__item", 55],
    [".approvals__item", 45],
    [".facts__list > li", 60],
    [".faq details", 22],
    [".cta__grid > *", 90],
    [".trust-strip li", 70],
    [".contact-list > li", 45]
  ];

  var items = [];

  groups.forEach(function (group) {
    var step = group[1];
    Array.prototype.forEach.call(document.querySelectorAll(group[0]), function (el) {
      var index = 0;
      var sibling = el.previousElementSibling;
      while (sibling) {
        if (sibling.matches(group[0])) index += 1;
        sibling = sibling.previousElementSibling;
      }
      items.push({ el: el, delay: Math.min(index * step, 260) });
    });
  });

  if (!items.length) return;

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  var viewport = window.innerHeight || 800;

  items.forEach(function (item) {
    var el = item.el;
    if (el.classList.contains("reveal")) return;
    el.style.setProperty("--reveal-delay", item.delay + "ms");
    el.classList.add("reveal");
    var box = el.getBoundingClientRect();
    if (box.top < viewport * 0.92) {
      el.classList.add("is-in");
    } else {
      observer.observe(el);
    }
  });
})();

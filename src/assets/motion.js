/* Motion layer for universitycredittransfer.in.

   Two things only: a header that lifts once you scroll, and sections that
   fade up as they come into view. No dependencies, no layout reads on scroll,
   and it steps aside completely for prefers-reduced-motion. With JS off the
   page is fully visible: the .reveal class is added here, never in the HTML. */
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

  /* ---- scroll reveal ---- */
  var groups = [
    [".section__head", 0],
    [".card", 55],
    [".callout", 0],
    [".steps > li", 45],
    [".faq details", 22],
    [".cta__grid > *", 90],
    [".trust-strip li", 70],
    [".ig-fallback", 0],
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
      items.push({ el: el, delay: Math.min(index * step, 240) });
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

(function () {
  var sel = document.getElementById("branch");
  var wrap = document.getElementById("branch-other-field");
  if (sel && wrap) {
    var other = document.getElementById("branch-other");
    var sync = function (focus) {
      var on = sel.value === "Other";
      wrap.hidden = !on;
      if (!other) return;
      if (on) { if (focus) other.focus({ preventScroll: true }); }
      else { other.value = ""; }
    };
    sel.addEventListener("change", function () { sync(true); });
    sync(false);
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nums = [].slice.call(document.querySelectorAll("[data-countup]"));
  if (!nums.length) return;

  function run(el) {
    var target = parseFloat(el.getAttribute("data-countup")) || 0;
    var suffix = el.getAttribute("data-suffix") || "";
    if (reduce) { el.textContent = target + suffix; return; }
    var start = null, dur = 850;
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (!("IntersectionObserver" in window)) { nums.forEach(run); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { io.unobserve(e.target); run(e.target); }
    });
  }, { threshold: 0.6 });
  nums.forEach(function (n) { io.observe(n); });
})();

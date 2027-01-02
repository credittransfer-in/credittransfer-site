(function () {
  function isOther(v) { return v === "Engineering / others" || v === "Other programs"; }
  var sel = document.getElementById("branch");
  var wrap = document.getElementById("branch-other-field");
  if (sel && wrap) {
    var other = document.getElementById("branch-other");
    var lbl = wrap.querySelector("label");
    var sync = function (focus) {
      var on = isOther(sel.value);
      wrap.hidden = !on;
      if (lbl && lbl.firstChild) lbl.firstChild.nodeValue = (sel.value === "Other programs" ? "Which program? " : "Your branch ");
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

/* Enquiry pop-up. Every page load, five seconds after the page opens.
   Everything lives here: no external library, no new markup in the pages, and
   the styles are injected with the script so the two can never go out of step.
   It posts to the same /api/enquiry the page form uses, and hands off to the
   same WhatsApp number, so a lead is never lost if the endpoint is unreachable. */
(function () {
  var DELAY = 5000;
  var WHATSAPP = "919744587777";
  var ENDPOINT = "/api/enquiry";
  var started = Date.now();
  var path = location.pathname;

  /* The credit transfer comparison page carries its own inline eligibility form,
     so the pop-up is suppressed there to avoid covering it. District pages
     under /credit-transfer/<district>/ are not affected. */
  if (path.indexOf("/admin/") === 0 || path.indexOf("/enquire/") === 0 ||
      path === "/credit-transfer/" || path === "/credit-transfer/index.html") return;

  var BRANCHES = ["Computer Science", "Electronics and Communication", "Electrical and Electronics",
    "Mechanical", "Civil", "Information Technology", "Artificial Intelligence / Data Science", "Engineering / others", "Other programs"];
  function isOther(v) { return v === "Engineering / others" || v === "Other programs"; }
  var YEARS = [];
  for (var y = 2026; y >= 2015; y--) YEARS.push(String(y));

  var CSS = [
    /* Above the sticky header (z-index 100) so it dims the whole page, but the
       mobile Call / WhatsApp bar is lifted above it so those two stay usable. */
    ".ucpop{position:fixed;inset:0;z-index:130;display:flex;align-items:center;justify-content:center;",
    "padding:16px;overflow:auto}",
    ".ucpop[hidden]{display:none}",
    ".ucpop__bd{position:fixed;inset:0;background:rgba(8,18,43,.55);opacity:0;transition:opacity .2s ease}",
    ".ucpop.is-open .ucpop__bd{opacity:1}",
    ".ucpop__card{position:relative;width:100%;max-width:440px;max-height:100%;overflow:auto;",
    "background:var(--card);border-radius:20px;box-shadow:var(--shadow-lift);padding:22px;",
    "opacity:0;transform:translateY(8px);transition:opacity .22s ease,transform .22s ease}",
    ".ucpop.is-open .ucpop__card{opacity:1;transform:none}",
    "@media (prefers-reduced-motion:reduce){.ucpop__card,.ucpop__bd{transition:none}}",
    ".action-bar{z-index:140}",
    ".ucpop__x{position:absolute;top:6px;right:6px;width:36px;height:36px;border:0;border-radius:50%;",
    "background:transparent;color:var(--muted);font-size:22px;line-height:1;cursor:pointer}",
    ".ucpop__x:hover{background:var(--paper-alt);color:var(--ink)}",
    ".ucpop__title{margin:0 34px 6px 0;font-family:var(--serif);font-size:21px;line-height:1.28;color:var(--ink)}",
    ".ucpop__sub{margin:0 0 14px;font-size:13.5px;line-height:1.5;color:var(--muted)}",
    ".ucpop__grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    ".ucpop__field{display:block}",
    ".ucpop__field--full{grid-column:1/-1}",
    ".ucpop__field[hidden]{display:none}",
    ".ucpop__field>span{display:block;font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;",
    "color:var(--muted);margin-bottom:5px}",
    ".ucpop__field input,.ucpop__field select{width:100%;height:42px;padding:0 11px;border:1px solid var(--line);",
    "border-radius:11px;background:#fff;font:inherit;font-size:14px;color:var(--ink)}",
    ".ucpop__field input:focus,.ucpop__field select:focus{outline:2px solid var(--blue);outline-offset:1px;border-color:transparent}",
    ".ucpop__field--bad input,.ucpop__field--bad select{border-color:#B3261E}",
    ".ucpop__hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}",
    ".ucpop__status{margin:10px 0 0;font-size:13px;line-height:1.45;color:#B3261E}",
    ".ucpop__status:empty{display:none}",
    /* Pinned to the bottom of the card, so on a short screen the button stays in
       view while the fields scroll behind it. The white halo hides the corners. */
    ".ucpop__submit{position:sticky;bottom:0;margin-top:12px;width:100%;height:48px;border:0;border-radius:12px;",
    "background:var(--blue);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer;",
    "box-shadow:0 0 0 10px var(--card),0 16px 30px -14px rgba(26,79,208,.75)}",
    ".ucpop__submit[disabled]{opacity:.65;cursor:default}",
    "@media (max-width:560px){.ucpop{padding:12px}.ucpop__card{padding:18px}",
    ".ucpop__grid{grid-template-columns:1fr}.ucpop__title{font-size:20px}}",
    /* Short screens (small phones, landscape): tighten so the button stays in view. */
    "@media (max-height:700px){.ucpop{padding:10px 12px}.ucpop__card{padding:16px}",
    ".ucpop__title{font-size:18px;margin-bottom:4px}.ucpop__sub{font-size:12.5px;margin-bottom:10px}",
    ".ucpop__grid{gap:8px}.ucpop__field>span{margin-bottom:4px}",
    ".ucpop__field input,.ucpop__field select{height:38px}}",
    /* Very short screens: trim once more so nothing important sits below the fold. */
    "@media (max-height:660px){.ucpop{padding:8px 10px}.ucpop__card{padding:12px}",
    ".ucpop__title{font-size:17px}.ucpop__sub{font-size:12px;margin-bottom:8px}",
    ".ucpop__grid{gap:6px}.ucpop__field input,.ucpop__field select{height:36px}",
    ".ucpop__submit{height:42px}}"
  ].join("");

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }

  function options(list) {
    return list.map(function (v) { return '<option value="' + v + '">' + v + "</option>"; }).join("");
  }

  var root = null, card = null, form = null, status = null, submit = null, lastFocus = null;

  function build() {
    var style = el("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    root = el("div", { "class": "ucpop", id: "ucpop", hidden: "" });
    root.innerHTML =
      '<div class="ucpop__bd" data-close></div>' +
      '<div class="ucpop__card" role="dialog" aria-modal="true" aria-labelledby="ucpop-title">' +
        '<button type="button" class="ucpop__x" data-close aria-label="Close">\u00d7</button>' +
        '<h2 class="ucpop__title" id="ucpop-title">Start Your Journey</h2>' +
        '<p class="ucpop__sub">Fill out the form below and our academic advisors will get back to you shortly.</p>' +
        '<form class="ucpop__form" novalidate>' +
          '<input class="ucpop__hp" type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
          '<div class="ucpop__grid">' +
            '<label class="ucpop__field"><span>Full name</span><input name="name" type="text" autocomplete="name" placeholder="Your full name"></label>' +
            '<label class="ucpop__field"><span>Mobile number</span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="10-digit number"></label>' +
            '<label class="ucpop__field"><span>Email (optional)</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
            '<label class="ucpop__field"><span>Engineering/ others</span><select name="branch">' + options(BRANCHES) + "</select></label>" +
            '<label class="ucpop__field ucpop__field--full" id="ucpop-other" hidden><span>Your branch</span><input name="branch_other" type="text" placeholder="e.g. Automobile Engineering"></label>' +
            '<label class="ucpop__field"><span>Previous university</span><input name="university" type="text" placeholder="e.g. KTU"></label>' +
            '<label class="ucpop__field"><span>Completion year</span><select name="year">' + options(YEARS) + "</select></label>" +
          "</div>" +
          '<p class="ucpop__status" role="status" aria-live="polite"></p>' +
          '<button type="submit" class="ucpop__submit">Send Message</button>' +
        "</form>" +
      "</div>";
    document.body.appendChild(root);

    card = root.querySelector(".ucpop__card");
    form = root.querySelector(".ucpop__form");
    status = root.querySelector(".ucpop__status");
    submit = root.querySelector(".ucpop__submit");

    root.addEventListener("click", function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute("data-close")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && root && !root.hidden) close();
    });
    form.elements["branch"].addEventListener("change", function () {
      var other = document.getElementById("ucpop-other");
      var on = isOther(this.value);
      other.hidden = !on;
      var lbl = other.querySelector("span");
      if (lbl) lbl.textContent = (this.value === "Other programs" ? "Which program?" : "Your branch");
      if (on) form.elements["branch_other"].focus({ preventScroll: true });
    });
    form.addEventListener("submit", send);
  }

  function fit() {
    /* Keep the card clear of the sticky header at the top and the Call / WhatsApp
       bar at the bottom, whatever the viewport size. */
    var hdr = document.querySelector(".site-header");
    var top = hdr ? Math.max(0, Math.round(hdr.getBoundingClientRect().bottom)) + 12 : 16;
    root.style.paddingTop = top + "px";
    var bar = document.querySelector(".action-bar");
    var bottom = 16;
    if (bar) {
      var cs = window.getComputedStyle(bar);
      if (cs.display !== "none" && cs.position === "fixed") {
        bottom = Math.max(16, Math.round(window.innerHeight - bar.getBoundingClientRect().top) + 8);
      }
    }
    root.style.paddingBottom = bottom + "px";
  }

  function open() {
    if (!root) build();
    lastFocus = document.activeElement;
    root.hidden = false;
    fit();
    window.addEventListener("resize", fit);
    requestAnimationFrame(function () { root.classList.add("is-open"); });
    var first = form.elements["name"];
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (first && !coarse) first.focus({ preventScroll: true });
  }

  function close() {
    if (!root || root.hidden) return;
    root.classList.remove("is-open");
    window.setTimeout(function () { root.hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function digits(v) { return (v || "").replace(/[^0-9]/g, ""); }
  function indianMobile(v) {
    var d = digits(v);
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
    return /^[6-9][0-9]{9}$/.test(d) ? d : null;
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v); }

  function bad(name, on) {
    var field = form.elements[name] ? form.elements[name].closest(".ucpop__field") : null;
    if (field) field.classList.toggle("ucpop__field--bad", !!on);
  }

  function details() {
    var branch = form.elements["branch"].value;
    if (isOther(branch) && form.elements["branch_other"].value.trim()) {
      branch = branch + ": " + form.elements["branch_other"].value.trim();
    }
    return {
      name: form.elements["name"].value.trim(),
      phone: indianMobile(form.elements["phone"].value) || form.elements["phone"].value.trim(),
      email: form.elements["email"].value.trim(),
      branch: branch,
      university: form.elements["university"].value.trim(),
      year: form.elements["year"].value,
      hp: form.elements["hp"].value,
      t: started
    };
  }

  function whatsappUrl(d) {
    var text = "Credit transfer enquiry\nName: " + d.name + "\nPhone: " + d.phone +
      (d.email ? "\nEmail: " + d.email : "") +
      "\nBranch: " + d.branch + "\nPrevious university: " + d.university +
      "\nCompletion year: " + d.year;
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text);
  }

  function send(e) {
    e.preventDefault();
    status.textContent = "";
    ["name", "phone", "email", "branch", "branch_other", "university"].forEach(function (n) { bad(n, false); });

    var ok = true, first = null;
    if (form.elements["name"].value.trim().length < 2) { bad("name", true); ok = false; first = first || "name"; }
    if (!indianMobile(form.elements["phone"].value)) { bad("phone", true); ok = false; first = first || "phone"; }
    if (form.elements["email"].value.trim() && !validEmail(form.elements["email"].value.trim())) { bad("email", true); ok = false; first = first || "email"; }
    if (!form.elements["branch"].value) { bad("branch", true); ok = false; first = first || "branch"; }
    if (isOther(form.elements["branch"].value) && !form.elements["branch_other"].value.trim()) { bad("branch_other", true); ok = false; first = first || "branch_other"; }
    if (!form.elements["university"].value.trim()) { bad("university", true); ok = false; first = first || "university"; }
    if (!ok) {
      status.textContent = "Please check the highlighted fields.";
      if (first && form.elements[first]) form.elements[first].focus({ preventScroll: true });
      return;
    }

    var d = details();
    status.textContent = "";
    submit.disabled = true;
    submit.textContent = "Sending\u2026";

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(d)
    })
      .then(function (res) { return res.json().then(function (b) { return { ok: res.ok && b.ok, body: b }; }); })
      .then(function (r) {
        if (!r.ok) throw new Error("rejected");
        window.location.assign(whatsappUrl(d));
      })
      .catch(function () {
        submit.disabled = false;
        submit.textContent = "Send Message";
        status.innerHTML = "Could not send. Please try again, or " +
          '<a href="' + whatsappUrl(d) + '" target="_blank" rel="noopener">send the same details on WhatsApp</a>.';
      });
  }

  if (document.readyState === "complete") window.setTimeout(open, DELAY);
  else window.addEventListener("load", function () { window.setTimeout(open, DELAY); });
})();

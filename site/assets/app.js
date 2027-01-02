/* credittransfer.in — enquiry form.
   Posts the enquiry to our own endpoint (/api/enquiry), which stores it and
   emails it to the team. WhatsApp stays as an alternative path, and is also the
   fallback if the endpoint is unreachable, so a lead is never silently lost. */

(function () {
  var WHATSAPP_NUMBER = "919744587777"; // +91 97445 87777
  var ENDPOINT = "/api/enquiry";

  var form = document.getElementById("enquiry-form");
  if (!form) return;

  var status = document.getElementById("form-status");
  var done = document.getElementById("form-done");
  var started = document.getElementById("form-started");
  var waOpen = document.getElementById("wa-open");
  var submitBtn = form.querySelector('button[type="submit"]');

  if (started) started.value = String(Date.now());

  function showError(field, message) {
    var wrap = field.closest(".field");
    if (!wrap) return;
    wrap.classList.add("field--invalid");
    var err = wrap.querySelector(".field__error");
    if (err && message) err.textContent = message;
    field.setAttribute("aria-invalid", "true");
  }

  function clearError(field) {
    var wrap = field.closest(".field");
    if (!wrap) return;
    wrap.classList.remove("field--invalid");
    field.removeAttribute("aria-invalid");
  }

  function digits(value) {
    return (value || "").replace(/[^0-9]/g, "");
  }

  function indianMobile(value) {
    var d = digits(value);
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
    return /^[6-9][0-9]{9}$/.test(d) ? d : null;
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value);
  }

  var OTHER_BRANCHES = ["Engineering / others", "Other programs"];
  function isOther(v) { return OTHER_BRANCHES.indexOf(v) !== -1; }

  function details() {
    return {
      name: form.elements["name"].value.trim(),
      phone: indianMobile(form.elements["phone"].value) || form.elements["phone"].value.trim(),
      email: form.elements["email"].value.trim(),
      branch: (isOther(form.elements["branch"].value) && form.elements["branch_other"] && form.elements["branch_other"].value.trim()) ? (form.elements["branch"].value + ": " + form.elements["branch_other"].value.trim()) : form.elements["branch"].value,
      university: form.elements["university"].value.trim(),
      year: form.elements["year"].value
    };
  }

  function whatsappUrl(d) {
    var text = "Credit transfer enquiry\nName: " + d.name + "\nPhone: " + d.phone +
      (d.email ? "\nEmail: " + d.email : "") +
      "\nBranch: " + d.branch + "\nPrevious university: " + d.university +
      "\nCompletion year: " + d.year;
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
  }

  form.addEventListener("input", function (event) {
    if (event.target.matches("input, select, textarea")) clearError(event.target);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var name = form.elements["name"];
    var phone = form.elements["phone"];
    var email = form.elements["email"];
    var branch = form.elements["branch"];
    var university = form.elements["university"];
    var year = form.elements["year"];
    var valid = true;

    if (!name.value.trim()) { showError(name); valid = false; }
    if (!indianMobile(phone.value)) { showError(phone); valid = false; }
    if (email.value.trim() && !validEmail(email.value.trim())) { showError(email); valid = false; }
    if (!branch.value) { showError(branch); valid = false; }
    if (isOther(branch.value) && form.elements["branch_other"] && !form.elements["branch_other"].value.trim()) { showError(form.elements["branch_other"]); valid = false; }
    if (!university.value.trim()) { showError(university); valid = false; }
    if (!year.value) { showError(year); valid = false; }

    if (!valid) {
      if (status) status.textContent = "Please check the highlighted fields.";
      var firstBad = form.querySelector(".field--invalid input, .field--invalid select");
      if (firstBad) firstBad.focus();
      return;
    }

    var d = details();
    d.hp = form.elements["hp"].value;
    d.t = Number(started && started.value) || 0;

    if (status) status.textContent = "Sending…";
    if (submitBtn) submitBtn.disabled = true;

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(d)
    })
      .then(function (res) {
        return res.json().then(function (body) { return { ok: res.ok && body.ok, body: body }; });
      })
      .then(function (result) {
        if (!result.ok) {
          if (result.body && result.body.fields) {
            Object.keys(result.body.fields).forEach(function (key) {
              var field = form.elements[key];
              if (field) showError(field, result.body.fields[key]);
            });
          }
          throw new Error("rejected");
        }
        /* Saved and notified. Only now hand off to WhatsApp, so a slow or
           blocked hand-off can never cost the lead. */
        var url = whatsappUrl(d);
        showDone(url);
        window.location.assign(url);
      })
      .catch(function () {
        if (submitBtn) submitBtn.disabled = false;
        if (status) {
          status.innerHTML = "";
          status.appendChild(document.createTextNode("Something went wrong at our end. Please try again, or "));
          var a = document.createElement("a");
          a.href = whatsappUrl(d);
          a.target = "_blank";
          a.rel = "noopener";
          a.textContent = "send the same details on WhatsApp";
          status.appendChild(a);
          status.appendChild(document.createTextNode("."));
        }
      });
  });

  function showDone(url) {
    if (!done) return;
    var fields = form.querySelectorAll(".field, button[type=submit], #form-status");
    for (var i = 0; i < fields.length; i++) fields[i].style.display = "none";
    done.hidden = false;
    if (waOpen && url) waOpen.href = url;
    done.setAttribute("tabindex", "-1");
    done.focus();
  }
})();

/* The owner's shortcut: double-click the brand mark to open the content
   manager at /admin/. In the header a single click still goes home; in the
   footer a single click does nothing. Ordinary visitors get no hint that it
   exists. This sits in its own block, outside the enquiry form code, so it runs
   on every page. */
(function () {
  var ADMIN = "/admin/";
  var DOUBLE_MS = 350;

  function wire(el, goHomeOnSingleClick) {
    if (!el) return;
    var timer = null;

    el.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      if (timer) {
        clearTimeout(timer);
        timer = null;
        event.preventDefault();
        window.location.href = ADMIN;
        return;
      }

      if (goHomeOnSingleClick) {
        event.preventDefault();
        timer = setTimeout(function () {
          timer = null;
          window.location.href = el.getAttribute("href") || "/";
        }, DOUBLE_MS);
      } else {
        timer = setTimeout(function () { timer = null; }, DOUBLE_MS);
      }
    });

    // Enter on the header logo is one navigation, so cancel the pending click.
    el.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    });
  }

  wire(document.querySelector(".site-header .brand"), true);
  wire(document.querySelector(".site-footer .footer-brand"), false);
})();

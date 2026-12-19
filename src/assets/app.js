/* credittransfer.in — enquiry form.
   No backend: the form composes a WhatsApp message to the admissions number
   and opens it in the visitor's own WhatsApp. Swap in a real endpoint later
   by changing submitToWhatsApp() below. */

(function () {
  var WHATSAPP_NUMBER = "919744587777"; // +91 97445 87777

  var form = document.getElementById("enquiry-form");
  if (!form) return;

  var status = document.getElementById("form-status");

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

  form.addEventListener("input", function (event) {
    if (event.target.matches("input, select, textarea")) clearError(event.target);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var name = form.elements["name"];
    var phone = form.elements["phone"];
    var stage = form.elements["stage"];
    var college = form.elements["college"];
    var message = form.elements["message"];

    var valid = true;

    if (!name.value.trim()) {
      showError(name, "Please enter your name.");
      valid = false;
    }

    var phoneDigits = digits(phone.value);
    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      showError(phone, "Please enter a 10-digit mobile number.");
      valid = false;
    }

    if (!valid) {
      var firstInvalid = form.querySelector(".field--invalid input, .field--invalid select");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var lines = [
      "Credit transfer enquiry",
      "",
      "Name: " + name.value.trim(),
      "Phone: " + phone.value.trim(),
      "Completed: " + stage.value,
      college.value.trim() ? "College / university: " + college.value.trim() : "",
      message.value.trim() ? "Details: " + message.value.trim() : ""
    ].filter(Boolean);

    var url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));

    if (status) {
      status.textContent =
        "Opening WhatsApp with your details. If nothing opens, call or message +91 97445 87777 directly.";
      status.classList.add("is-visible");
    }

    window.open(url, "_blank", "noopener");
  });
})();


/* Instagram feed slot.
   A feed widget dropped into #ig-feed renders its posts there. Until it does,
   the grid stays hidden and the follow card below it carries the section, so a
   widget that is slow, blocked or broken never leaves a blank block behind. */
(function () {
  var feed = document.getElementById("ig-feed");
  var fallback = document.getElementById("ig-fallback");
  if (!feed) return;

  var revealed = false;

  function reveal() {
    if (revealed) return;
    if (feed.querySelector("iframe, img, a, blockquote, .instagram-media, [class*=feed]") || feed.children.length) {
      revealed = true;
      feed.hidden = false;
      if (fallback) fallback.hidden = true;
    }
  }

  try {
    new MutationObserver(reveal).observe(feed, { childList: true, subtree: true });
  } catch (e) {}

  var tries = 0;
  var timer = setInterval(function () {
    reveal();
    if (revealed || ++tries > 40) clearInterval(timer);
  }, 500);
})();


/* Header logo: single click goes home, a quick double click opens the content
   manager at /admin/. The owner asked for this as a shortcut for himself; it is
   deliberately silent for everyone else, so there is no label, tooltip or hint
   anywhere on the page. Keyboard activation is left alone, and modifier or
   middle clicks still do what the browser normally does. */
(function () {
  var brand = document.querySelector(".site-header .brand");
  if (!brand) return;

  var DOUBLE_MS = 350;
  var lastClick = 0;
  var timer = null;
  var href = brand.getAttribute("href") || "index.html";

  function goHome() {
    lastClick = 0;
    timer = null;
    window.location.href = href;
  }

  brand.addEventListener("click", function (event) {
    // Keyboard (detail 0) and modified clicks keep their native behaviour.
    if (event.detail === 0) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var now = new Date().getTime();

    if (timer && now - lastClick < DOUBLE_MS) {
      event.preventDefault();
      clearTimeout(timer);
      timer = null;
      lastClick = 0;
      window.location.href = "/admin/";
      return;
    }

    event.preventDefault();
    lastClick = now;
    clearTimeout(timer);
    timer = setTimeout(goHome, DOUBLE_MS);
  });
})();

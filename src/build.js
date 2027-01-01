#!/usr/bin/env node
/**
 * Builds the universitycredittransfer.in static site from content/*.json and src/templates.
 *
 *   node src/build.js
 *
 * Output goes to public/. No dependencies, no network.
 *
 * Template syntax, deliberately small:
 *   {{ path }}              insert a value, HTML-escaped
 *   {{{ path }}}            insert a value raw (for content that contains markup)
 *   {{#each path}} ... {{/each}}     loop, item fields addressed as {{ this.field }}
 *   {{#if path}} ... {{else}} ... {{/if}}
 *   {{> partial-name }}     include src/templates/partials/partial-name.html
 *   {{ icon "name" }}       inline SVG from the icon set below
 *   {{ page.url }} etc.     page-level values supplied by the build
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "content");
const TEMPLATE_DIR = path.join(ROOT, "src", "templates");
const PARTIAL_DIR = path.join(TEMPLATE_DIR, "partials");
const ASSET_DIR = path.join(ROOT, "src", "assets");
const OUT_DIR = path.join(ROOT, "public");

/* ---------------------------------------------------------------- icons */

const ICONS = {
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v12H4z"/><path d="M8 10h8M8 14h5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M21 12l-9 5-9-5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  pinStrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.5 6 .9-4.3 4.3 1 6-5.3-2.9L6.7 19.7l1-6L3.4 9.4l6-.9L12 3z"/></svg>',
  transfer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h11"/><path d="M11 3l4 4-4 4"/><path d="M20 17H9"/><path d="M13 13l-4 4 4 4"/></svg>',
  transferStrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h11"/><path d="M11 3l4 4-4 4"/><path d="M20 17H9"/><path d="M13 13l-4 4 4 4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  shieldStrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>',
  phoneThin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.6-5.8c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.1-.2 0-.4.1-.5l.5-.6.2-.5v-.5l-.7-1.6c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-.9 1-.9 2.2s.9 2.5 1 2.6c.1.2 1.7 2.7 4.2 3.7 2 .8 2.5.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.2-.2-.4-.3z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg>',
  mark: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h7l4 4v12H7z"/><path d="M9.5 13.5h5"/><path d="M12 11l2.5 2.5L12 16"/></svg>'
};

/* ------------------------------------------------------------ first paint */

/* The stylesheet travels inside the page. On a slow or flaky connection the
   separate CSS request could fail after the HTML had already painted, and the
   site showed up unstyled: the brand mark rendered at full size and the nav as
   a bulleted list. Inlining removes that request entirely. The external file is
   still published for anything that asks for it, and the icon SVGs carry their
   own width and height so they can never balloon if a style is late. */

let INLINE_CSS = null;

function inlineCss() {
  if (INLINE_CSS === null) {
    INLINE_CSS = fs.readFileSync(path.join(ASSET_DIR, "styles.css"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .replace(/\s*([{}])\s*/g, "$1")
      .replace(/;}/g, "}")
      // Relative asset URLs resolve against the stylesheet's folder, not the
      // page. Inlined, they would look for the font at the site root.
      .replace(/url\((["']?)(?!(?:data:|https?:|\/|#))([^"')]+)\1\)/g, 'url("/assets/$2")')
      .trim();
  }
  return INLINE_CSS;
}

/* --------------------------------------------------------- owner shortcut */

/* Double-click (or double-tap) the brand mark to open the content manager at
   /admin/. The handler travels inside the page rather than in app.js: app.js is
   served with a four-hour max-age, so a browser that fetched it before the
   shortcut existed kept the old copy and the shortcut silently did nothing.
   Inline, it arrives with the HTML, which is always revalidated. Idempotent. */

const ADMIN_SHORTCUT = [
  "<script>",
  "/* Owner shortcut: double-click or double-tap the brand mark opens /admin/.",
  "   Inline so a cached app.js can never leave it out. */",
  "(function () {",
  "  var ADMIN = '/admin/', WAIT = 400;",
  "  function wire(el, homeOnSingle) {",
  "    if (!el) return;",
  "    var t = null;",
  "    el.style.touchAction = 'manipulation';",
  "    el.addEventListener('click', function (e) {",
  "      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;",
  "      if (t) {",
  "        clearTimeout(t); t = null;",
  "        e.preventDefault();",
  "        window.location.href = ADMIN;",
  "        return;",
  "      }",
  "      if (homeOnSingle) {",
  "        e.preventDefault();",
  "        t = setTimeout(function () {",
  "          t = null;",
  "          window.location.href = el.getAttribute('href') || '/';" ,
  "        }, WAIT);",
  "      } else {",
  "        t = setTimeout(function () { t = null; }, WAIT);",
  "      }",
  "    });",
  "    el.addEventListener('keydown', function (e) {",
  "      if (e.key !== 'Enter' && e.key !== ' ') return;",
  "      if (t) { clearTimeout(t); t = null; }",
  "    });",
  "  }",
  "  wire(document.querySelector('.site-header .brand'), true);",
  "  wire(document.querySelector('.site-footer .footer-brand'), false);",
  "})();",
  "</script>"
].join("\n");

function adminShortcut(html) {
  if (html.indexOf("var ADMIN = '/admin/', WAIT = 400;") !== -1) return html;
  if (html.indexOf("</body>") === -1) return html;
  return html.replace("</body>", ADMIN_SHORTCUT + "\n</body>");
}

/* ------------------------------------------------------------ asset versions */

/* The zone in front of the site instructs browsers to cache assets for four
   hours, so a changed app.js could keep running from a visitor's cache long
   after a deploy - once for four hours, and it looked like a broken site.
   Stamping each script's URL with a hash of its own bytes gives a changed file
   a new URL, so it is fetched at once, while an unchanged one stays cached. */

const HASHES = {};

function assetHash(file) {
  if (!HASHES[file]) {
    HASHES[file] = crypto.createHash("sha256")
      .update(fs.readFileSync(path.join(ASSET_DIR, file)))
      .digest("hex").slice(0, 10);
  }
  return HASHES[file];
}

function versionAssets(html) {
  return html.replace(/src="assets\/([A-Za-z0-9_.-]+\.js)"/g, function (whole, file) {
    return 'src="assets/' + file + "?v=" + assetHash(file) + '"';
  });
}

// Cloudflare Pages serves every page from its own directory, so internal links
// carry a trailing slash and *.html links are folded to it. One pass here keeps
// the templates, the content files and the hand-written 404 in step.
function stripHtmlExt(html) {
  return html.replace(/href="([^"]*)"/g, function (match, url) {
    if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(url)) return match;
    if (url === "index.html" || url === "/index.html") return 'href="/"';
    const hit = url.match(/^\/?([^"#]+)\.html(#[^"]*)?$/);
    if (!hit) return match;
    return 'href="/' + hit[1] + "/" + (hit[2] || "") + '"';
  });
}

function firstPaint(html) {
  return stripHtmlExt(versionAssets(adminShortcut(html))
    .replace(/<link[^>]*href="[^"]*styles\.css"[^>]*>/g, "<style>" + inlineCss() + "</style>")
    .replace(/<svg (?![^>]*\swidth=)/g, '<svg width="24" height="24" '));
}

/* ------------------------------------------------------------- helpers */

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function lookup(ctx, expr) {
  const parts = String(expr).trim().split(".");
  let cur = ctx;
  for (const part of parts) {
    if (cur == null) return undefined;
    if (part === "this") continue;
    cur = cur[part];
  }
  return cur;
}

const BLOCK = /\{\{#(each|if)\s+([^}]+?)\}\}/g;
const ELSE_LEN = "{{else}}".length;

function render(template, ctx) {
  let out = "";
  let i = 0;

  while (i < template.length) {
    const open = template.indexOf("{{", i);
    if (open === -1) {
      out += template.slice(i);
      break;
    }
    out += template.slice(i, open);

    // find the block opener at this position
    BLOCK.lastIndex = open;
    const m = BLOCK.exec(template);
    const isBlock = m && m.index === open;

    if (isBlock) {
      const kind = m[1];
      const expr = m[2].trim();
      const closeTag = `{{/${kind}}}`;
      const bodyStart = open + m[0].length;
      const end = findBlockEnd(template, bodyStart, kind);
      const body = template.slice(bodyStart, end.start);
      i = end.after;

      if (kind === "each") {
        const list = lookup(ctx, expr) || [];
        const elseIdx = topLevelElse(body);
        const loopBody = elseIdx === -1 ? body : body.slice(0, elseIdx);
        const emptyBody = elseIdx === -1 ? "" : body.slice(elseIdx + ELSE_LEN);
        if (!list.length) out += render(emptyBody, ctx);
        else {
          for (const item of list) {
            const child = Object.create(ctx);
            if (item && typeof item === "object") Object.assign(child, item);
            child.this = item;
            out += render(loopBody, child);
          }
        }
      } else {
        const elseIdx = topLevelElse(body);
        const truthy = !!lookup(ctx, expr);
        if (elseIdx === -1) out += truthy ? render(body, ctx) : "";
        else out += truthy ? render(body.slice(0, elseIdx), ctx) : render(body.slice(elseIdx + ELSE_LEN), ctx);
      }
      continue;
    }

    const close = template.indexOf("}}", open);
    if (close === -1) {
      out += template.slice(open);
      break;
    }
    const raw = template[open + 2] === "{";
    const inner = template.slice(open + (raw ? 3 : 2), raw ? close - 1 : close).trim();
    i = raw ? close + 3 : close + 2;

    if (inner.startsWith(">")) {
      const name = inner.slice(1).trim();
      out += render(readPartial(name), ctx);
    } else if (inner.startsWith("encode ")) {
      const value = lookup(ctx, inner.slice(7).trim());
      out += encodeURIComponent(value == null ? "" : String(value));
    } else if (inner.startsWith("icon ")) {
      const arg = inner.slice(5).trim();
      const name = arg.startsWith('"') ? arg.slice(1, arg.lastIndexOf('"')) : lookup(ctx, arg);
      if (!ICONS[name]) throw new Error("Unknown icon: " + name + " (from " + inner + ")");
      out += ICONS[name];
    } else {
      const value = inner === "this" ? ctx.this : lookup(ctx, inner);
      if (value == null) {
        throw new Error("Missing value for {{" + inner + "}}");
      }
      out += raw ? String(value) : esc(value);
    }
  }
  return out;
}

function findBlockEnd(template, from, kind) {
  let depth = 1;
  const re = new RegExp("\\{\\{#" + kind + "\\s[^}]+?\\}\\}|\\{\\{/" + kind + "\\}\\}", "g");
  re.lastIndex = from;
  let m;
  while ((m = re.exec(template))) {
    if (m[0].startsWith("{{#")) depth += 1;
    else {
      depth -= 1;
      if (depth === 0) return { start: m.index, after: m.index + m[0].length };
    }
  }
  throw new Error("Unclosed {{#" + kind + "}} block");
}

function topLevelElse(body) {
  let depth = 0;
  const re = /\{\{#(each|if)\s[^}]+?\}\}|\{\{\/(each|if)\}\}|\{\{else\}\}/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[0].startsWith("{{#")) depth += 1;
    else if (m[0].startsWith("{{/")) depth -= 1;
    else if (depth === 0) return m.index;
  }
  return -1;
}

const partialCache = new Map();
function readPartial(name) {
  if (partialCache.has(name)) return partialCache.get(name);
  const file = path.join(PARTIAL_DIR, name + ".html");
  if (!fs.existsSync(file)) throw new Error("Missing partial: " + name);
  const text = fs.readFileSync(file, "utf8");
  partialCache.set(name, text);
  return text;
}

function readJSON(file) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), "utf8"));
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}


/* ------------------------------------------------------- structured data */

function stripTags(html) {
  return String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSchema(site, content, page) {
  const base = "https://universitycredittransfer.in";
  const org = {
    "@type": "Organization",
    "@id": base + "/#organization",
    name: site.name,
    url: base + "/",
    logo: base + "/assets/logo.png",
    image: base + "/assets/og-image.png",
    telephone: site.phone.tel,
    email: site.email || undefined,
    sameAs: [site.instagram.url]
  };

  const offices = (site.offices || []).map((office) => ({
    "@type": "LocalBusiness",
    "@id": base + "/#" + office.name.toLowerCase(),
    name: site.name + " " + office.name,
    parentOrganization: { "@id": base + "/#organization" },
    telephone: site.phone.tel,
    email: site.email || undefined,
    url: base + "/",
    address: {
      "@type": "PostalAddress",
      streetAddress: stripTags(office.address).replace(/,?\s*Kerala\s*\d{6}$/, ""),
      addressLocality: office.name === "Calicut" ? "Kozhikode" : office.name,
      addressRegion: "Kerala",
      postalCode: (stripTags(office.address).match(/(\d{6})/) || [])[1] || undefined,
      addressCountry: "IN"
    }
  }));

  const graph = [org, ...offices, {
    "@type": "WebSite",
    "@id": base + "/#website",
    url: base + "/",
    name: site.name,
    publisher: { "@id": base + "/#organization" },
    inLanguage: "en-IN"
  }];

  if (content.faq && content.faq.items && content.faq.items.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": base + "/#faq",
      mainEntity: content.faq.items.map((item) => ({
        "@type": "Question",
        name: stripTags(item.question),
        acceptedAnswer: { "@type": "Answer", text: stripTags(item.answer) }
      }))
    });
  }

  if (page.nav !== "home") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: base + "/" },
        { "@type": "ListItem", position: 2, name: content.meta.title.split("|")[0].trim(), item: base + "/" + page.file }
      ]
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

/* ------------------------------------------- pages the templates do not cover */

/* The approved pre-build site in site/ still carries pages the templates do not
   generate: the blog index and its posts, the credit-transfer hub and the six
   district pages. The build carries them through unchanged so publishing never
   takes a live URL down, and puts their assets under /legacy/assets/ so the two
   designs' app.js and site.css cannot overwrite each other. */
const LEGACY_DIR = path.join(ROOT, "site");
const LEGACY_ASSET_DIR = path.join(OUT_DIR, "legacy", "assets");

/* Pages the templates own. The legacy copy of each one is skipped, so the new
   build stays the version that is served. */
const GENERATED_PATHS = [
  "index.html",
  "404.html",
  "admin/index.html",
  "how-credit-transfer-works/index.html",
  "credit-transfer-eligibility/index.html",
  "enquire/index.html"
];

function walkFiles(dir, base, exts, out) {
  out = out || [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = base ? base + "/" + entry.name : entry.name;
    if (entry.isDirectory()) walkFiles(full, rel, exts, out);
    else if (exts.some(function (ext) { return entry.name.endsWith(ext); })) out.push(rel);
  }
  return out;
}

function legacyPages() {
  return walkFiles(LEGACY_DIR, "", [".html"], []).filter(function (rel) {
    return GENERATED_PATHS.indexOf(rel) === -1;
  });
}

function namespaceAssets(text) {
  return text
    .split('"/assets/').join('"/legacy/assets/')
    .split("'/assets/").join("'/legacy/assets/")
    .split("(/assets/").join("(/legacy/assets/")
    .split("../assets/").join("/legacy/assets/");
}

function copyLegacy() {
  const pages = legacyPages();
  if (!pages.length) return pages;

  const legacyAssets = path.join(LEGACY_DIR, "assets");
  if (fs.existsSync(legacyAssets)) {
    copyDir(legacyAssets, LEGACY_ASSET_DIR);
    for (const rel of walkFiles(LEGACY_ASSET_DIR, "", [".css", ".js"], [])) {
      const file = path.join(LEGACY_ASSET_DIR, rel);
      const source = fs.readFileSync(file, "utf8");
      const patched = namespaceAssets(source);
      if (patched !== source) fs.writeFileSync(file, patched);
    }
  }

  for (const rel of pages) {
    const source = fs.readFileSync(path.join(LEGACY_DIR, rel), "utf8");
    const dest = path.join(OUT_DIR, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, namespaceAssets(source));
  }
  return pages;
}

function sitemap(pages, legacy) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const entries = pages.map(function (page) {
    return {
      path: page.file === "index.html" ? "" : page.file.replace(/\.html$/, "") + "/",
      changefreq: page.nav === "home" ? "weekly" : "monthly",
      priority: page.priority
    };
  }).concat((legacy || []).map(function (rel) {
    return { path: rel.replace(/index\.html$/, ""), changefreq: "monthly", priority: "0.5" };
  }));
  const urls = entries.map((entry) => {
    const loc = "https://universitycredittransfer.in/" + entry.path;
    return "  <url>\n" +
      "    <loc>" + loc + "</loc>\n" +
      "    <lastmod>" + today + "</lastmod>\n" +
      "    <changefreq>" + entry.changefreq + "</changefreq>\n" +
      "    <priority>" + entry.priority + "</priority>\n" +
      "  </url>";
  }).join("\n");
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n";
}

/* --------------------------------------------------------------- build */

function main() {
  const site = readJSON("site.json");
  const sharedForm = readJSON("contact.json").form;
  const pages = [
    { file: "index.html", template: "home", content: "home.json", nav: "home", priority: "1.0" },
    { file: "how-credit-transfer-works.html", template: "process", content: "process.json", nav: "process", priority: "0.8" },
    { file: "credit-transfer-eligibility.html", template: "eligibility", content: "eligibility.json", nav: "eligibility", priority: "0.8" },
    { file: "enquire.html", template: "contact", content: "contact.json", nav: "contact", priority: "0.6" }
  ];

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const page of pages) {
    const template = fs.readFileSync(path.join(TEMPLATE_DIR, page.template + ".html"), "utf8");
    const content = readJSON(page.content);
    const ctx = {
      site,
      // One form, three placements: the definition lives in content/contact.json
      // and every page renders the same partial from it.
      form: sharedForm,
      page: {
        nav: page.nav,
        file: page.file,
        path: page.file === "index.html" ? "/" : "/" + page.file.replace(/\.html$/, "") + "/",
        isHome: page.nav === "home",
        isProcess: page.nav === "process",
        isEligibility: page.nav === "eligibility",
        isContact: page.nav === "contact"
      },
      content
    };
    ctx.schema = JSON.stringify(buildSchema(site, content, page), null, 2);
    const html = render(template, ctx);
    // Each page is written as its own directory index, so the site keeps the
    // trailing-slash URLs it has always had.
    const rel = page.file === "index.html" ? "index.html" : page.file.replace(/\.html$/, "") + "/index.html";
    const dest = path.join(OUT_DIR, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, firstPaint(html));
    console.log("built", rel, (html.length / 1024).toFixed(1) + " KB");
  }

  const legacy = copyLegacy();
  console.log("carried", legacy.length, "legacy pages");

  fs.writeFileSync(path.join(OUT_DIR, "sitemap.xml"), sitemap(pages, legacy));
  // Serve the same robots.txt the live site serves: site/ is the real publish
  // directory, and keeping a second hand-written copy here is how the two drift.
  fs.writeFileSync(path.join(OUT_DIR, "robots.txt"), fs.readFileSync(path.join(LEGACY_DIR, "robots.txt"), "utf8"));

  copyDir(ASSET_DIR, path.join(OUT_DIR, "assets"));
  // A real 404 page: Cloudflare Pages serves it with a 404 status, so unknown
  // paths stop returning the home page as a 200 (soft 404).
  const STATIC_DIR = path.join(ROOT, "src", "static");
  if (fs.existsSync(STATIC_DIR)) copyDir(STATIC_DIR, OUT_DIR);
  // Plain-HTML files that ship from src/static (the 404 page) get the same
  // treatment. Already-built pages have no stylesheet link left, so this stays
  // idempotent and is safe to run on every build.
  fs.readdirSync(OUT_DIR).filter(function (name) {
    return name.endsWith(".html");
  }).forEach(function (name) {
    const file = path.join(OUT_DIR, name);
    const source = fs.readFileSync(file, "utf8");
    const patched = firstPaint(source);
    if (patched !== source) fs.writeFileSync(file, patched);
  });
  fs.copyFileSync(path.join(ASSET_DIR, "favicon.ico"), path.join(OUT_DIR, "favicon.ico"));
  copyDir(path.join(ROOT, "src", "admin"), path.join(OUT_DIR, "admin"));
  // The CMS lives at /admin/, so a relative image path in a content file resolves
  // against /admin/. Keep a copy of the assets there so previews load.
  copyDir(ASSET_DIR, path.join(OUT_DIR, "admin", "assets"));
  console.log("copied assets");
}

main();

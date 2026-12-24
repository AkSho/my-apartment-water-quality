// lib/report-template.js
// Single source of truth for the /report page HTML.
// Consumed by api/report.js. Do NOT duplicate this template elsewhere.

const fs = require("fs");
const path = require("path");

let _systemsCache = null;
function loadSystems() {
  if (_systemsCache) return _systemsCache;
  try {
    const filePath = path.join(process.cwd(), "data", "water-systems.json");
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    _systemsCache = data.systems;
  } catch (err) {
    _systemsCache = [];
  }
  return _systemsCache;
}

function findSystemLink(record) {
  if (!record) return "";
  if (record.estimated) {
    return `<p style="margin-top:10px">Verified utility numbers, city by city: <a href="/water-hardness">US water hardness by city</a></p>`;
  }
  const systems = loadSystems();
  const cityState = record.city_or_county;
  const match = systems.find(s => `${s.city}, ${s.state}` === cityState);
  if (!match) return "";
  return `<p style="margin-top:10px"><a href="/water-hardness/${match.slug}">See the full ${match.city} water hardness report</a></p>`;
}

const SOURCES = {
  usgs: {
    label: "USGS water hardness classification",
    url: "https://www.usgs.gov/special-topics/water-science-school/science/hardness-water"
  },
  ijd_hair: {
    label: "International Journal of Dermatology hard-water hair study",
    url: "https://pubmed.ncbi.nlm.nih.gov/26711619/"
  },
  jid: {
    label: "Journal of Investigative Dermatology hard-water skin study",
    url: "https://www.jidonline.org/article/S0022-202X(17)32938-X/fulltext"
  }
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date());
}

function bandClass(band) {
  if (band === "Soft") return "soft";
  if (band === "Moderately hard") return "moderate";
  if (band === "Hard") return "hard";
  return "very-hard";
}

function markerPosition(ppm) {
  return Math.max(7, Math.min(93, (Math.min(ppm, 240) / 240) * 100));
}

function scoreLine(record) {
  const ppm = Number(record.ppm);
  if (record.band === "Very hard") {
    if (ppm <= 200) return "Hardness bands per the U.S. Geological Survey, the federal agency that maps the nation's water. That sits just past the 'very hard' line on the USGS scale.";
    return `Hardness bands per the U.S. Geological Survey, the federal agency that maps the nation's water. That's ${Math.round(((ppm - 180) / 180) * 100)}% past the point where the USGS scale tops out.`;
  }
  if (record.band === "Hard") return "Hardness bands per the U.S. Geological Survey, the federal agency that maps the nation's water. That's firmly in the 'hard' band.";
  if (record.band === "Moderately hard") return "Hardness bands per the U.S. Geological Survey, the federal agency that maps the nation's water. That's mid-scale: enough to notice on fixtures and hair over time.";
  return "Hardness bands per the U.S. Geological Survey, the federal agency that maps the nation's water. That's genuinely soft water. Your water is in the minority.";
}

function meaningCopy(record) {
  if (record.band === "Soft") {
    return `
      <p>Good news: hardness is one problem you don't have. The mineral film that frustrates most of the country isn't building up on your hair and skin, and if you're still fighting frizz or post-shower dryness, water hardness is a suspect you can cross off the list. Chlorine is worth ruling out next, since it's the other water variable that changes by city.</p>
    `;
  }

  if (record.band === "Moderately hard") {
    return `
      <p>Water in the moderately hard range carries enough dissolved calcium and magnesium to leave a film behind slowly. On glass and fixtures, that can show up as spots and light buildup. On hair and skin, the effect is subtler than very hard water, but still real enough for some people to notice: hair that feels coated faster than expected, and skin that feels a little tight after washing. The travel contrast is there, but not dramatic.</p>
      <p>Research backs the pattern. An electron-microscope study in the <em>International Journal of Dermatology</em> found heavier mineral deposits and a rougher, thinner strand after thirty days of hard-water washing, and researchers in the <em>Journal of Investigative Dermatology</em> found hard water leaves significantly more soap residue on skin after washing. Both are linked below.</p>
    `;
  }

  const bandWord = escapeHtml(record.band).toLowerCase();
  return `
    <p>Water in the ${bandWord} range carries enough dissolved calcium and magnesium that every rinse leaves a thin mineral film behind. On your shower door, that film builds into the white crust you can see. On hair, it builds into a coating you can feel: strands that seem dry no matter how much conditioner they drink, and frizz that ignores product. Waves and curls fall flat by day two. On skin, the minerals react with soap and keep it from rinsing away fully, which is the tight, squeaky feeling after you towel off.</p>
    <p>Research backs the pattern. An electron-microscope study in the <em>International Journal of Dermatology</em> found heavier mineral deposits and a rougher, thinner strand after thirty days of hard-water washing. And researchers in the <em>Journal of Investigative Dermatology</em> found hard water leaves significantly more soap residue on skin after washing, drawing moisture out through the skin barrier. Both are linked below.</p>
    <p>If your hair or skin behaves noticeably better when you travel, this is the mechanism. It was never your products.</p>
  `;
}

function gaugeHtml(record) {
  return `
    <div class="gauge" aria-label="Water hardness gauge">
      <div class="gauge-marker" style="left:${markerPosition(record.ppm)}%">${Number(record.ppm)}</div>
      <div class="gauge-bar">
        <div class="gauge-band soft">Soft<br>0-60</div>
        <div class="gauge-band moderate">Moderately hard<br>61-120</div>
        <div class="gauge-band hard">Hard<br>121-180</div>
        <div class="gauge-band very-hard">Very hard<br>181+</div>
      </div>
    </div>
  `;
}

function sourcesHtml() {
  return `
    <section>
      <span class="section-rule">Sources</span>
      <h2>Where this number comes from</h2>
      <ol class="sources-list">
        <li><a href="${SOURCES.usgs.url}" target="_blank" rel="noopener">${SOURCES.usgs.label}</a> — the four-band scale your number is plotted on.</li>
        <li id="methodology"><strong>How we estimate your zip code</strong>
          <details>
            <summary>See methodology</summary>
            <p>We map county-level USGS hardness data to zip prefixes, supplementing with utility water-quality records where available. Zip codes that fall back to prefix-level data are labeled as estimates throughout the report.</p>
          </details>
        </li>
        <li><a href="${SOURCES.ijd_hair.url}" target="_blank" rel="noopener">${SOURCES.ijd_hair.label}</a> — mineral deposits measured on the strand surface under an electron microscope after thirty days of hard-water washing.</li>
        <li><a href="${SOURCES.jid.url}" target="_blank" rel="noopener">${SOURCES.jid.label}</a> — the skin study: hard water left significantly more soap residue on skin after washing.</li>
      </ol>
    </section>
  `;
}

function productBandParam(band) {
  if (band === "Hard") return "hard";
  if (band === "Very hard") return "veryhard";
  return "";
}

function productUrl(record) {
  const band = productBandParam(record.band);
  return band
    ? `https://agsoftener.com/?band=${encodeURIComponent(band)}&xd=myapt`
    : "https://agsoftener.com/?xd=myapt";
}

// Days between recharges for the card: 170 divided by the page's own hardness in gpg (ppm / 17.1), rounded to a whole number, capped at 25 (the longest figure on file for the two-cartridge set).
function rechargeDays(ppm) {
  return Math.min(Math.round(170 / (Number(ppm) / 17.1)), 25);
}

function revealHtml(record) {
  if (record.band === "Soft") {
    return `
      <section>
        <span class="section-rule">Check another zip code</span>
        <h2>Want to check another zip code?</h2>
        <p>Try somewhere you used to live, or somewhere you're moving.</p>
        <form class="unknown-form" data-relookup>
          <label>Zip code
            <input name="zip" type="text" inputmode="numeric" maxlength="5" placeholder="Another zip code" required>
          </label>
          <button type="submit">Look up zip</button>
        </form>
      </section>
    `;
  }

  return `
    <section class="reveal-section" id="reveal">
      <span class="section-rule">Analysis</span>
      <h2>Why the things you've tried keep wearing off</h2>
      <p>If you've been through the clarifying shampoos and the vinegar rinses (maybe even a filtered showerhead) and everything drifted back to normal within a few weeks, the missing piece is that filtering and softening are two different jobs.</p>
      <p>A shower filter reduces chlorine. That's worthwhile, and it's also all that most of them do. The certification most shower filters carry (NSF/ANSI 177) covers chlorine reduction only. The calcium and magnesium in your water pass straight through the filter and onto you. Even filters with 'hard water' printed on the box will admit in the fine print that they don't remove hardness minerals.</p>
      <p>The only thing that removes hardness minerals is a water softener, which swaps the calcium and magnesium out of the water through a process called ion exchange. It's the technology inside whole-house softening systems, and it's why people who have one say they could never go back. The catch has always been that whole-house systems cost thousands and require plumbing you may not own the right to touch.</p>
      <p class="disclosure">This free report is supported by AG Softener. Here is why it is relevant to your result.</p>
      <div class="panel ag-card" id="ag-water-softener">
        <div class="product-placeholder">
          <img src="../assets/in-shower-1000g-b.webp" alt="AG Softener product.">
        </div>
        <div>
          ${(record.band === "Very hard" || record.band === "Hard") ? '<p>At ' + Number(record.ppm) + ' mg/L, your water is in the range both studies above were measuring. This is the category of fix that number calls for.</p>' : ''}
          <h3>AG Softener is a portable shower water softener built for renters.</h3>
          <p>Real ion-exchange softening (the whole-house technology, sized for a shower). You don't need to drill or call a plumber. It's easy to take down when you're ready to move.</p>
          <div class="fact-rows">
            <div>Water tests soft on a standard hardness strip</div>
            <div>With two cartridges: 2,000 g of softening resin. The most of any in-shower softener. About ${rechargeDays(Number(record.ppm))} days between recharges. $279, free shipping.</div>
          </div>
          <a class="button-link" href="${productUrl(record)}" target="_blank" rel="noopener" data-ag-cta>SEE HOW AG SOFTENER WORKS</a>
          <p class="secondary-link">No rush. Your report is downloadable and this page isn't going anywhere.</p>
        </div>
      </div>
      <p>Either way, now you know your number. Most people never do.</p>
    </section>
  `;
}

function relookupFormHtml() {
  return `
    <form class="unknown-form" data-relookup>
      <label>Zip code
        <input name="zip" type="text" inputmode="numeric" maxlength="5" placeholder="Another zip code" required>
      </label>
      <button type="submit">Look up zip</button>
    </form>
  `;
}

function css() {
  return `
      :root {
        --ink: #111;
        --muted: #4b5563;
        --paper: #f5f1df;
        --panel: #fffdf4;
        --line: #1f2937;
        --blue: #0645ad;
        --blue-dark: #002f75;
        --yellow: #ffe77a;
        --green: #b8d98f;
        --orange: #efb36a;
        --red: #c86f58;
      }

      * {
        box-sizing: border-box;
      }

      html {
        scroll-behavior: smooth;
      }

      body {
        margin: 0;
        color: var(--ink);
        background:
          linear-gradient(rgba(255, 255, 255, .5) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255, 255, 255, .5) 1px, transparent 1px),
          var(--paper);
        background-size: 26px 26px;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 16px;
        line-height: 1.45;
      }

      a {
        color: var(--blue);
        text-decoration: underline;
      }

      .page {
        width: min(100%, 980px);
        margin: 0 auto;
        background: var(--panel);
        border-left: 2px solid var(--line);
        border-right: 2px solid var(--line);
        box-shadow: 0 0 0 4px rgba(31, 41, 55, .06);
      }

      .utility-bar {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 8px 10px;
        color: #fff;
        background: #243447;
        font-size: 12px;
        text-transform: uppercase;
      }

      header,
      section {
        padding: 18px 10px;
        border-bottom: 2px solid var(--line);
      }

      header {
        background:
          linear-gradient(180deg, rgba(255, 255, 255, .92), rgba(255, 253, 244, .97)),
          repeating-linear-gradient(90deg, rgba(6, 69, 173, .10) 0 8px, transparent 8px 32px);
        border-bottom: 3px double var(--line);
      }

      h1,
      h2,
      h3,
      p {
        margin-top: 0;
      }

      h1 {
        margin-bottom: 8px;
        font-family: Georgia, "Times New Roman", serif;
        font-size: clamp(34px, 10vw, 54px);
        line-height: .98;
      }

      h2 {
        margin-bottom: 10px;
        font-family: Georgia, "Times New Roman", serif;
        font-size: clamp(25px, 7vw, 36px);
        line-height: 1.05;
      }

      h3 {
        margin-bottom: 8px;
        font-size: 19px;
      }

      button,
      .button-link {
        display: inline-block;
        min-height: 46px;
        padding: 10px 12px;
        border: 3px solid #111;
        border-radius: 0;
        color: #111;
        background: var(--yellow);
        font: 900 16px/1.1 Arial, Helvetica, sans-serif;
        text-align: center;
        text-transform: uppercase;
        text-decoration: none;
        cursor: pointer;
        box-shadow: 3px 3px 0 #111;
      }

      input {
        width: 100%;
        min-height: 45px;
        padding: 9px 10px;
        border: 2px solid var(--line);
        border-radius: 0;
        background: #fff;
        color: var(--ink);
        font: inherit;
        box-shadow: inset 2px 2px 0 rgba(0, 0, 0, .08);
      }

      label {
        display: grid;
        gap: 4px;
        font-size: 13px;
        font-weight: 700;
      }

      form {
        display: grid;
        gap: 8px;
      }

      .report-header {
        display: grid;
        gap: 12px;
      }

      .header-meta {
        display: grid;
        gap: 4px;
        margin: 0;
        font-size: 13px;
        font-weight: 700;
      }

      .section-rule,
      .label-chip {
        display: inline-block;
        margin-bottom: 8px;
        padding: 2px 6px;
        border: 1px solid var(--line);
        background: #e5e7eb;
        font-size: 12px;
        font-weight: 900;
        text-transform: uppercase;
      }

      .panel {
        padding: 10px;
        border: 2px solid var(--line);
        background: #fff;
      }

      .score-panel {
        border-width: 3px;
      }

      .score-top {
        display: grid;
        gap: 8px;
      }

      .ppm-number {
        margin: 0 0 8px;
        font-family: Georgia, "Times New Roman", serif;
        font-size: clamp(54px, 18vw, 96px);
        font-weight: 900;
        line-height: 1;
      }

      .ppm-number span {
        font-family: Arial, Helvetica, sans-serif;
        font-size: 16px;
        font-weight: 900;
      }

      .band-name {
        margin: 0;
        padding: 5px 8px;
        border: 2px solid var(--line);
        width: fit-content;
        background: var(--yellow);
        font-weight: 900;
        text-transform: uppercase;
      }

      .gauge {
        position: relative;
        margin: 14px 0 8px;
        padding-top: 18px;
      }

      .gauge-marker {
        position: absolute;
        top: 0;
        left: 0;
        transform: translateX(-50%);
        max-width: 54px;
        padding: 0 4px;
        border: 1px solid #111;
        background: #fff;
        font-size: 12px;
        font-weight: 900;
        text-align: center;
      }

      .gauge-bar {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        border: 2px solid var(--line);
      }

      .gauge-band {
        min-height: 58px;
        padding: 6px 4px;
        border-right: 1px solid var(--line);
        font-size: 11px;
        font-weight: 900;
        text-align: center;
      }

      .gauge-band:last-child {
        border-right: 0;
      }

      .soft {
        background: var(--green);
      }

      .moderate {
        background: #d7ca75;
      }

      .hard {
        background: var(--orange);
      }

      .very-hard {
        background: var(--red);
      }

      .source-line {
        margin: 10px 0 0;
        color: var(--muted);
        font-size: 13px;
        font-weight: 700;
      }

      .sources-list {
        display: grid;
        gap: 7px;
        margin: 0;
        padding-left: 20px;
      }

      .disclosure {
        margin: 0 0 10px;
        font-weight: 700;
      }

      .ag-card {
        display: grid;
        gap: 12px;
        background: #fff;
      }

      .product-placeholder {
        border: 2px solid var(--line);
        background: #f8fafc;
      }

      .product-placeholder img {
        display: block;
        width: 100%;
        aspect-ratio: 1;
        object-fit: cover;
      }

      .fact-rows {
        display: grid;
        gap: 6px;
        margin: 10px 0;
      }

      .fact-rows div {
        padding: 7px;
        border: 1px solid var(--line);
        background: #f8fafc;
        font-weight: 700;
      }

      .secondary-link {
        margin-top: 12px;
        margin-bottom: 0;
        font-size: 13px;
      }

      .loading-skeleton {
        display: grid;
        gap: 10px;
      }

      .skeleton-line {
        height: 20px;
        border: 1px solid #94a3b8;
        background: repeating-linear-gradient(90deg, #e5e7eb 0 18px, #f8fafc 18px 36px);
      }

      .unknown-form {
        max-width: 360px;
        margin-top: 10px;
      }

      .error-text {
        color: #7f1d1d;
        font-weight: 900;
      }

      footer {
        padding: 12px 10px 18px;
        background: #243447;
        color: #fff;
        font-size: 13px;
        text-align: center;
      }

      @media (min-width: 720px) {
        body {
          padding: 18px;
        }

        header,
        section {
          padding: 24px 22px;
        }

        .report-header {
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: start;
        }

        .score-top {
          grid-template-columns: auto 1fr;
          align-items: center;
        }

        .ag-card {
          grid-template-columns: 240px minmax(0, 1fr);
          align-items: start;
        }
      }

      @media print {
        body {
          background: #fff;
          padding: 0;
        }

        .page {
          border: 0;
          box-shadow: none;
          width: 100%;
        }

        .utility-bar,
        .download-button,
        .reveal-section,
        footer {
          display: none !important;
        }

        a {
          color: #111;
        }
      }
  `;
}

function clientScript(record, zip) {
  // Minimal client-side JS: event binding and tracking only.
  // Rendering is handled server-side by this template module.
  const recordJson = record ? JSON.stringify(record).replace(/<\//g, '<\\/') : 'null';
  const zipJson = JSON.stringify(zip || '').replace(/<\//g, '<\\/');

  return `
    <script>
      var __RECORD__ = ${recordJson};
      var __ZIP__ = ${zipJson};

      function track(name, payload) {
        var event = {
          name: name,
          payload: payload || {},
          timestamp: new Date().toISOString()
        };
        var events = JSON.parse(localStorage.getItem("waterReportEvents") || "[]");
        events.push(event);
        localStorage.setItem("waterReportEvents", JSON.stringify(events));
        console.log("[water-report-event]", event);
      }

      function bindRelookup() {
        document.querySelectorAll("[data-relookup]").forEach(function(form) {
          form.addEventListener("submit", function(event) {
            event.preventDefault();
            var nextZip = form.elements.zip.value.trim();
            if (!/^\\d{5}$/.test(nextZip)) {
              form.elements.zip.focus();
              return;
            }
            track("relookup_used", { from_zip: __ZIP__, to_zip: nextZip });
            window.location.href = "/report?zip=" + encodeURIComponent(nextZip);
          });
        });
      }

      function bindAgCta() {
        var cta = document.querySelector("[data-ag-cta]");
        if (!cta || !__RECORD__) return;
        cta.addEventListener("click", function() {
          track("ag_cta_click", { zip: __RECORD__.zip, band: __RECORD__.band });
        });
      }

      function observeReveal() {
        var reveal = document.getElementById("reveal");
        if (!reveal || !__RECORD__ || !("IntersectionObserver" in window)) return;
        var tracked = false;
        var observer = new IntersectionObserver(function(entries) {
          if (tracked) return;
          if (entries.some(function(e) { return e.isIntersecting; })) {
            tracked = true;
            track("scrolled_to_reveal", { zip: __RECORD__.zip, band: __RECORD__.band });
            observer.disconnect();
          }
        }, { threshold: 0.25 });
        observer.observe(reveal);
      }

      document.getElementById("downloadReport").addEventListener("click", function() {
        track("download_click", { zip: __ZIP__ });
        window.print();
      });

      if (__RECORD__) {
        track("report_viewed", { zip: __RECORD__.zip, band: __RECORD__.band });
        if (typeof fbq === "function" && __RECORD__.band !== "Soft") {
          fbq("trackCustom", "HardWaterResult", { band: __RECORD__.band });
        }
        bindAgCta();
        observeReveal();
      } else if (__ZIP__) {
        track("unknown_zip_shown", { zip: __ZIP__ });
      }
      bindRelookup();
    </script>
  `;
}

function metaDescription(record) {
  if (!record) return 'A public-data shower water hardness report by zip code.';
  const ppm = record.ppm;
  const band = record.band.toLowerCase();
  if (record.estimated) {
    // Prefix estimate: state name only
    const area = record.city_or_county.replace(/ ZIP-prefix estimate$/, '');
    const desc = `${record.zip} (${area}) water tests ${band}, around ${ppm} ppm based on public data. See your full shower water report.`;
    return desc.length <= 155 ? desc : `${record.zip} (${area}) water tests ${band}, around ${ppm} ppm based on public data.`;
  }
  // Exact match: city name
  const area = record.city_or_county;
  const desc = `${record.zip} (${area}) water tests ${band} at ${ppm} ppm. See your full shower water report.`;
  return desc.length <= 155 ? desc : `${record.zip} (${area}) water tests ${band} at ${ppm} ppm.`;
}

function pageShell({ title, headExtra, metaDesc, headerMeta, bodyContent, record, zip }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(metaDesc || 'A public-data shower water hardness report by zip code.')}">
    ${headExtra || ''}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/favicon.ico" type="image/x-icon">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <style>${css()}</style>
    <!-- Meta Pixel Code (suppressed for internal traffic) -->
    <script>
    if(localStorage.getItem("ag_internal")!=="1"){
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', '4190953217702726');
    fbq('track', 'PageView');
    }
    </script>
    <noscript><img height="1" width="1" style="display:none"
    src="https://www.facebook.com/tr?id=4190953217702726&ev=PageView&noscript=1"
    /></noscript>
    <!-- End Meta Pixel Code -->
    <script>(function(){var p=new URLSearchParams(location.search);if(p.get("internal")==="1")localStorage.setItem("ag_internal","1");if(p.get("internal")==="0")localStorage.removeItem("ag_internal");if(localStorage.getItem("ag_internal")!=="1"){var s=document.createElement("script");s.defer=true;s.src="/_vercel/insights/script.js";document.head.appendChild(s)}})()</script>
  </head>
  <body>
    <main class="page">
      <div class="utility-bar">
        <span>Public lookup tool</span>
        <span>My Apartment's Water Quality</span>
      </div>

      <header class="report-header">
        <div>
          <p class="label-chip">Water report</p>
          <h1>Your water report</h1>
          <div class="header-meta" id="reportMeta">
            ${headerMeta}
          </div>
        </div>
        <button class="download-button" type="button" id="downloadReport">Download report</button>
      </header>

      <div id="app">
        ${bodyContent}
      </div>

      <footer>
        MyApartmentWaterQuality.com is an independent lookup tool, not affiliated with any government agency. Hardness data is sourced from public USGS and utility records.
      </footer>
    </main>
    ${clientScript(record, zip)}
    <script src="/assets/first-touch.js"></script>
    <script>(function(){document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-ag-cta]");if(!a)return;try{var ft=JSON.parse(localStorage.getItem("myapt_ft")||"{}");var u=new URL(a.href);if(ft.lp)u.searchParams.set("mlp",ft.lp);if(ft.fbclid&&!u.searchParams.has("fbclid"))u.searchParams.set("fbclid",ft.fbclid);if(ft.utm){for(var k in ft.utm){if(ft.utm.hasOwnProperty(k)&&!u.searchParams.has(k))u.searchParams.set(k,ft.utm[k])}}a.href=u.toString()}catch(x){}})})()</script>
  </body>
</html>`;
}

function renderKnown(record) {
  const estimateLabel = record.verified_prefix
    ? '<p class="label-chip">Verified utility data</p>'
    : record.estimated
      ? '<p class="label-chip"><a href="#methodology" style="color:inherit;text-decoration:none">Estimated from ZIP-prefix data</a></p>'
      : '';
  const qaLabel = record.qa_only ? '<p class="label-chip">QA-only sample</p>' : '';

  const headerMeta = `
    <span>Zip: ${escapeHtml(record.zip)}</span>
    <span>Source area: ${escapeHtml(record.city_or_county)}</span>
    <span>Generated: ${todayLabel()}</span>
  `;

  const sourceLine = record.verified_prefix
    ? 'Source: ' + escapeHtml(record.utility_name) + ', ' + escapeHtml(record.source_year) + '. If your building isn\'t served by ' + escapeHtml(record.utility_name) + ', your number may differ; your water bill names your utility.'
    : record.estimated
      ? 'Estimated: method under <a href="#methodology">"How we estimate your zip code"</a> below.'
      : 'Source: ' + escapeHtml(record.source_label) + '. Every displayed number in this report carries its source.';

  const bodyContent = `
    <section>
      <span class="section-rule">Score module</span>
      <div class="panel score-panel">
        <div class="score-top">
          <div>
            <p class="ppm-number">${Number(record.ppm)}<span> mg/L</span></p>
            <p class="band-name ${bandClass(record.band)}">${escapeHtml(record.band)}</p>
          </div>
          <div>
            ${estimateLabel}
            ${qaLabel}
            <h2>${escapeHtml(record.estimated ? record.city_or_county.replace(/ ZIP-prefix estimate$/, '') : record.city_or_county)} shower water</h2>
            <p>${scoreLine(record)}</p>
          </div>
        </div>
        ${gaugeHtml(record)}
      </div>
      <p class="source-line">${sourceLine}</p>
      ${findSystemLink(record)}
    </section>
    <section>
      <span class="section-rule">Hair and skin meaning</span>
      <h2>What this means for your hair and skin</h2>
      ${meaningCopy(record)}
    </section>
    ${sourcesHtml()}
    ${revealHtml(record)}
  `;

  return pageShell({
    title: `${record.zip} Water Report | MyApartmentWaterQuality.com`,
    metaDesc: metaDescription(record),
    headerMeta,
    bodyContent,
    record,
    zip: record.zip
  });
}

function renderUnknown(zip) {
  const headerMeta = `
    <span>Zip: ${escapeHtml(zip || "missing")}</span>
    <span>Source area: not found</span>
    <span>Generated: ${todayLabel()}</span>
  `;

  const bodyContent = `
    <section>
      <span class="section-rule">No match</span>
      <h2>That zip code is not in the live lookup yet.</h2>
      <p class="error-text">We captured your request and are still expanding coverage. Try a nearby zip code, or check back as more utility and public records are added.</p>
      ${relookupFormHtml()}
    </section>
  `;

  return pageShell({
    title: 'Your Water Report | MyApartmentWaterQuality.com',
    headExtra: '<meta name="robots" content="noindex">',
    headerMeta,
    bodyContent,
    record: null,
    zip
  });
}

function renderError() {
  const headerMeta = `
    <span>Zip: missing or invalid</span>
    <span>Source area: not found</span>
    <span>Generated: ${todayLabel()}</span>
  `;

  const bodyContent = `
    <section>
      <span class="section-rule">Lookup error</span>
      <h2>We couldn't run that lookup.</h2>
      <p class="error-text">Check that the zip code has five digits, or try a nearby zip code while coverage expands.</p>
      ${relookupFormHtml()}
    </section>
  `;

  return pageShell({
    title: 'Your Water Report | MyApartmentWaterQuality.com',
    headExtra: '<meta name="robots" content="noindex">',
    headerMeta,
    bodyContent,
    record: null,
    zip: ''
  });
}

module.exports = { renderKnown, renderUnknown, renderError };

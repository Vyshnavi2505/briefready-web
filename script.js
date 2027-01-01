"use strict";
// After deploying, replace the second address with your Render URL (no slash at the end)
const API_URL = ["localhost", "127.0.0.1", ""].includes(location.hostname)
  ? "https://briefready-fullstack.onrender.com"
  : "https://briefready-fullstack.onrender.com";
const STORE = "briefready-v1";
const SAMPLES = {
  web: "Hi! We need a website for our bakery. It should have a contact form and a photo gallery, but maybe online ordering later. Make it modern and simple. We will provide the photos. We want it live quickly.",
  mobile: "We want a mobile app for Android and iOS where members can book classes. It must send notifications. It should be user-friendly. Our budget is $5,000 and we need it within 8 weeks.",
  design: "Can you design a logo and a flyer for our cafe? We like something affordable but premium. Please deliver PNG and PDF files by Friday. Two rounds of revisions should be included.",
  software: "We need an inventory system for our warehouse staff. It must include login, search and reports. Not sure about barcode scanning yet. It should be fast and easy to use."
};

/* ---------- Rendering ---------- */
const SECTIONS = [
  ["overview", "Project title and overview"], ["confirmed", "Confirmed requirements", "Each item quotes the client's words."],
  ["unclear", "Unclear wording", "Needs client confirmation."], ["missing", "Missing information", "Not found in the request. Check it yourself too."],
  ["deliverables", "Deliverables checklist", "Suggested next steps, not client requirements."],
  ["questions", "Questions to ask the client"], ["original", "Original client request"]
];
const $ = id => document.getElementById(id);
let brief = null, timer, controller;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function field(value, label, onInput, rows = 2) {
  const box = el("textarea", { value, rows });
  box.setAttribute("aria-label", label);
  box.addEventListener("input", () => { onInput(box.value); save(); });
  return box;
}
// Original text with unclear and tentative words marked
function highlight(box, text) {
  const terms = (brief.terms || []).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  box.replaceChildren();
  if (!terms.length) return box.append(text);
  // Splitting on a captured group puts matched words at the odd positions
  text.split(new RegExp(`\\b(${terms.join("|")})\\b`, "gi"))
    .forEach((part, i) => box.append(i % 2 ? el("mark", { textContent: part }) : part));
}
function renderStats() {
  const done = brief.deliverables.filter(d => d.done).length;
  $("stats").replaceChildren(...[[brief.confirmed.length, "Confirmed"], [brief.unclear.length, "Unclear"],
    [brief.missing.length, "Missing"], [`${done}/${brief.deliverables.length}`, "Deliverables done"]]
    .map(([n, t]) => el("div", {}, el("b", { textContent: n }), t)));
}
function render() {
  $("results").hidden = !brief;
  $("empty").hidden = !!brief;
  $("sections").replaceChildren();
  if (!brief) return;
  renderStats();
  SECTIONS.forEach(([key, heading, hint]) => {
    const copy = el("button", { textContent: "Copy", onclick: () => copyText(sectionText(key, heading)) });
    copy.setAttribute("aria-label", "Copy " + heading);
    const card = el("section", { id: key, className: "card" },
      el("div", { className: "card-head" }, el("h2", { textContent: heading }), copy));
    if (hint) card.append(el("p", { className: "hint", textContent: hint }));

    if (key === "overview") {
      card.append(field(brief.title, "Project title", v => brief.title = v, 1),
        field(brief.overview, "Overview", v => brief.overview = v, 3));
    } else if (key === "original") {
      const marked = el("p", { className: "highlight" });
      highlight(marked, brief.original);
      card.append(field(brief.original, "Original request", v => { brief.original = v; highlight(marked, v); }, 6),
        el("label", { textContent: "Unclear words highlighted" }), marked,
        el("label", { textContent: "Statements not classified (review these)" }),
        field(brief.other, "Unclassified statements", v => brief.other = v, 3));
    } else {
      const isCheck = key === "deliverables";
      brief[key].forEach((item, i) => {
        const row = el("div", { className: "item" });
        if (isCheck) {
          const tick = el("input", { type: "checkbox", checked: item.done, onchange: () => { item.done = tick.checked; save(); renderStats(); } });
          tick.setAttribute("aria-label", "Mark done");
          row.append(tick);
        }
        row.append(field(isCheck ? item.text : item, heading, v => isCheck ? item.text = v : brief[key][i] = v),
          el("button", { className: "remove", textContent: "Remove", onclick: () => { brief[key].splice(i, 1); save(); render(); } }));
        card.append(row);
      });
      if (!brief[key].length) card.append(el("p", { className: "hint", textContent: "Nothing here yet. Add an item if needed." }));
      card.append(el("button", { textContent: "Add item", onclick: () => {
        brief[key].push(isCheck ? { text: "", done: false } : "");
        save(); render();
        const boxes = $(key).querySelectorAll("textarea");
        boxes[boxes.length - 1].focus();
      } }));
    }
    $("sections").append(card);
  });
}

/* ---------- Copy, save, feedback ---------- */
function sectionText(key, heading) {
  let body;
  if (key === "overview") body = `${brief.title}\n${brief.overview}`;
  else if (key === "original") body = brief.original + (brief.other.trim() ? `\n\nUnclassified statements:\n${brief.other}` : "");
  else if (key === "deliverables") body = brief[key].filter(i => i.text.trim()).map(i => `[${i.done ? "x" : " "}] ${i.text}`).join("\n");
  else body = brief[key].filter(t => t.trim()).map(t => "- " + t.replace(/\n/g, "\n  ")).join("\n");
  return `${heading.toUpperCase()}\n${body || "None listed."}`;
}
async function copyText(text) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); }
  catch {
    const temp = el("textarea", { value: text });
    document.body.append(temp);
    temp.select();
    ok = document.execCommand("copy");
    temp.remove();
  }
  toast(ok ? "Copied" : "Copy failed. Select the text and copy it manually.");
}
function toast(message) {
  $("toast").textContent = message;
  $("toast").className = "show";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").className = "", 2000);
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ request: $("request").value, brief })); }
  catch { toast("Could not save in this browser."); }
}
function setBusy(busy) {
  $("loading").hidden = !busy;
  document.querySelectorAll("#generate, [data-sample]").forEach(b => b.disabled = busy);
  $("request").readOnly = busy;
}
const fullText = () => SECTIONS.map(([k, h]) => sectionText(k, h)).join("\n\n");

/* ---------- Events ---------- */
$("generate").onclick = () => {
  const text = $("request").value.trim();
  $("error").textContent = !text ? "Paste a client request first, or try a sample."
    : text.split(/\s+/).length < 3 || !/[a-z]/i.test(text) ? "Enter at least three words describing the request." : "";
  if ($("error").textContent) return $("request").focus();
  if (brief && !confirm("Replace the current brief? Your edits will be lost.")) return;
  setBusy(true);
  $("results").hidden = $("empty").hidden = true;
  let value = 0;
  $("progress").value = 0;
  $("stage").textContent = "Sending the request…";
  // The bar stops at 90% until the server answers
  timer = setInterval(() => {
    value = Math.min(90, value + 5);
    $("progress").value = value;
    $("stage").textContent = value < 90 ? "Analyzing the request…" : "Waiting for the server (a sleeping server can take a minute)…";
  }, 80);
  requestBrief(text);
};
async function requestBrief(text) {
  const current = controller = new AbortController();
  const timeout = setTimeout(() => current.abort(), 90000);
  try {
    const response = await fetch(`${API_URL}/api/brief`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: text }), signal: current.signal
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The server could not analyze the request.");
    if (current !== controller) return; // reset was pressed
    brief = data;
    save();
    render();
    $("results").scrollIntoView();
  } catch (error) {
    if (current !== controller) return;
    $("error").textContent = error.name === "AbortError" ? "The server took too long. Please try again."
      : ["TypeError", "SyntaxError"].includes(error.name) ? `Could not reach the backend at ${API_URL}. Check that it is running.`
      : error.message;
    render();
  } finally {
    clearTimeout(timeout);
    if (current === controller) { clearInterval(timer); setBusy(false); }
  }
}
document.querySelectorAll("[data-sample]").forEach(button => button.onclick = () => {
  const current = $("request").value.trim();
  if (current && !Object.values(SAMPLES).includes(current) && !confirm("Replace your request text with this sample?")) return;
  $("request").value = SAMPLES[button.dataset.sample];
  $("error").textContent = "";
  save();
});
$("reset").onclick = () => {
  if (!confirm("Clear the request and the brief?")) return;
  clearInterval(timer); setBusy(false);
  controller?.abort(); controller = null;
  brief = null; $("request").value = ""; $("error").textContent = "";
  try { localStorage.removeItem(STORE); } catch { /* storage unavailable */ }
  render();
};
$("request").oninput = () => { $("error").textContent = ""; save(); };
$("copyAll").onclick = () => copyText(fullText());
$("download").onclick = () => {
  const link = el("a", { href: URL.createObjectURL(new Blob([fullText()], { type: "text/plain" })), download: "project-brief.txt" });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast("Download started");
};
$("print").onclick = () => window.print();
window.addEventListener("beforeprint", () => $("printArea").textContent = brief ? fullText() : "No brief has been generated yet.");

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "dark" ? "☀️" : "🌙";
}
let theme = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
try { theme = localStorage.getItem(STORE + "-theme") || theme; } catch { /* storage unavailable */ }
setTheme(theme);
$("theme").onclick = () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(next);
  try { localStorage.setItem(STORE + "-theme", next); } catch { /* storage unavailable */ }
};

/* Restore the last session */
try {
  const saved = JSON.parse(localStorage.getItem(STORE));
  if (saved) { $("request").value = saved.request || ""; brief = saved.brief; }
  render();
} catch { brief = null; render(); }

const CATEGORIES = {
  class: "Class", exam: "Exam", assignment: "Assignment", study: "Study session", other: "Club / other"
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]; // week starts Monday
 
// ===== 2. Date helpers =====
// We store dates as "YYYY-MM-DD" built from LOCAL time.
// (toISOString() uses UTC, which shifts dates by a day in India before 5:30 am.)
function toKey(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
function fromKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function toMinutes(t) { const [h, m] = t.split(":").map(Number); return h * 60 + m; }
function fmtTime(t) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}
 
// ===== 3. Storage (wrapped in try/catch: storage can be blocked) =====
async function loadFromServer(){
    showStatus("Loading...");
    try{
        const data = await apiGet();
        events = data.events;
        showStatus("");
    }catch(err){
        showStatus(err.message,true);
    }
    render();
}
 
// ===== 4. App state =====
const today = new Date();
let viewMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedKey = toKey(today);
let editingId = null;
let events = []; 
// First visit: add a few clearly-marked example events so the calendar isn't empty.

 
// ===== 5. Event logic =====
function eventsOn(key) {
  return events.filter(e => e.date === key).sort((a, b) => a.start.localeCompare(b.start));
}
// Two events clash if one starts before the other ends.
function clashes(e) {
  return events.some(o => o.id !== e.id && o.date === e.date &&
    toMinutes(e.start) < toMinutes(o.end) && toMinutes(o.start) < toMinutes(e.end));
}
 
// ===== 6. Rendering =====
const $ = id => document.getElementById(id);
 
function render() {
  renderMonth();
  renderDay();
  renderUpcoming();
}
 
function renderMonth() {
  $("monthLabel").textContent = viewMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  $("dow").innerHTML = WEEKDAYS.map(d => `<div>${d}</div>`).join("");
 
  // Find the Monday on or before the 1st of the month.
  const offset = (viewMonth.getDay() + 6) % 7;
  const start = addDays(viewMonth, -offset);
  const todayKey = toKey(today);
  let html = "";
 
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const key = toKey(d);
    const list = eventsOn(key);
    const cls = ["day"];
    if (d.getMonth() !== viewMonth.getMonth()) cls.push("out");
    if (key === todayKey) cls.push("today");
    if (key === selectedKey) cls.push("selected");
    const chips = list.slice(0, 3).map(e =>
      `<span class="chip cat-${e.category}"><span class="t">${e.start}</span>${escapeHtml(e.title)}</span>`
    ).join("");
    const more = list.length > 3 ? `<span class="more">+${list.length - 3} more</span>` : "";
    const label = d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) +
      (list.length ? `, ${list.length} event${list.length > 1 ? "s" : ""}` : "");
    html += `<button class="${cls.join(" ")}" data-key="${key}" aria-label="${label}">
      <span class="num">${d.getDate()}</span>${chips}${more}</button>`;
  }
  $("days").innerHTML = html;
}
 
function itemHtml(e, showDate) {
  const clash = clashes(e) ? `<span class="conflict">Overlaps another event</span>` : "";
  return `<li class="item cat-${e.category}">
    <div class="time">${fmtTime(e.start)}<br>${fmtTime(e.end)}</div>
    <div>
      <div class="title">${escapeHtml(e.title)}</div>
      <div class="meta"><span class="tag">${CATEGORIES[e.category]}</span>${e.note ? escapeHtml(e.note) : ""}${clash}</div>
    </div>
    <button class="btn ghost" data-edit="${e.id}" aria-label="Edit ${escapeHtml(e.title)}">Edit</button>
  </li>`;
}
 
function renderDay() {
  const d = fromKey(selectedKey);
  $("dayLabel").textContent = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const list = eventsOn(selectedKey);
  $("dayList").innerHTML = list.length
    ? list.map(e => itemHtml(e)).join("")
    : `<li class="empty">Nothing planned. Use “+ Add” to schedule something.</li>`;
}
 
function renderUpcoming() {
  let html = "";
  for (let i = 0; i < 7; i++) {
    const key = toKey(addDays(today, i));
    const list = eventsOn(key);
    if (!list.length) continue;
    const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" :
      fromKey(key).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
    html += `<li class="up-date">${label}</li>` + list.map(e => itemHtml(e)).join("");
  }
  $("upList").innerHTML = html || `<li class="empty">No events in the next week.</li>`;
}
 
function renderLegend() {
  $("legend").innerHTML = Object.entries(CATEGORIES)
    .map(([k, v]) => `<span class="cat-${k}"><i></i>${v}</span>`).join("");
  $("fCat").innerHTML = Object.entries(CATEGORIES)
    .map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
}
 
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
 
// ===== 7. Add / edit form =====
function openForm(ev) {
  editingId = ev ? ev.id : null;
  $("formTitle").textContent = ev ? "Edit event" : "Add event";
  $("fTitle").value = ev ? ev.title : "";
  $("fDate").value = ev ? ev.date : selectedKey;
  $("fStart").value = ev ? ev.start : "09:00";
  $("fEnd").value = ev ? ev.end : "10:00";
  $("fCat").value = ev ? ev.category : "class";
  $("fNote").value = ev ? ev.note : "";
  $("fError").textContent = "";
  $("deleteBtn").hidden = !ev;
  $("deleteBtn").textContent = "Delete";
  $("deleteBtn").dataset.armed = "";
  $("overlay").hidden = false;
  $("fTitle").focus();
}
function closeForm() { $("overlay").hidden = true; }
 
$("form").addEventListener("submit", async e => {
  e.preventDefault();
  const data = {
    title: $("fTitle").value.trim(),
    date: $("fDate").value,
    start: $("fStart").value,
    end: $("fEnd").value,
    category: $("fCat").value,
    note: $("fNote").value.trim()
  };
  // Quick checks before bothering the server
  if (!data.title) return showError("Give the event a title.");
  if (!data.date) return showError("Pick a date.");
  if (!data.start || !data.end) return showError("Set both a start and an end time.");
  if (toMinutes(data.end) <= toMinutes(data.start)) return showError("End time must be after the start time.");

  setBusy(true);
  try {
    const reply = editingId
      ? await apiPost("edit", { id: editingId, changes: data })
      : await apiPost("add", { event: data });
    events = reply.events;
    selectedKey = data.date;
    const d = fromKey(data.date);
    viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    closeForm();
    render();
  } catch (err) {
    showError(err.message);     // form stays open, nothing typed is lost
  } finally {
    setBusy(false);
  }
});

// Disables Save and Delete while a request is on its way
function setBusy(busy) {
  $("saveBtn").disabled = busy;
  $("deleteBtn").disabled = busy;
  $("saveBtn").textContent = busy ? "Saving…" : "Save";
}

function showError(msg) { $("fError").textContent = msg; }
 
// Delete needs a second click to confirm (browser confirm() dialogs are blocked here).
$("deleteBtn").addEventListener("click", async () => {
  const btn = $("deleteBtn");
  if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Click again to delete"; return; }
  setBusy(true);
  try {
    const reply = await apiPost("delete", { id: editingId });
    events = reply.events;
    closeForm();
    render();
  } catch (err) {
    showError(err.message);
  } finally {
    setBusy(false);
  }
});
$("cancelBtn").addEventListener("click", closeForm);
$("overlay").addEventListener("click", e => { if (e.target === $("overlay")) closeForm(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("overlay").hidden) closeForm(); });
 
// ===== 8. Other buttons =====
$("days").addEventListener("click", e => {
  const cell = e.target.closest(".day");
  if (!cell) return;
  selectedKey = cell.dataset.key;
  const d = fromKey(selectedKey);
  if (d.getMonth() !== viewMonth.getMonth()) viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  render();
});
document.addEventListener("click", e => {
  const id = e.target.dataset && e.target.dataset.edit;
  if (id) openForm(events.find(x => x.id === id));
});
$("prevBtn").onclick = () => { viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1); render(); };
$("nextBtn").onclick = () => { viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1); render(); };
$("todayBtn").onclick = () => { viewMonth = new Date(today.getFullYear(), today.getMonth(), 1); selectedKey = toKey(today); render(); };
$("addBtn").onclick = () => openForm(null);
$("addDayBtn").onclick = () => openForm(null);
 
// ===== Settings (script URL + key) =====
const SETTINGS_KEY = "timetable.settings";

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); return true; }
  catch { return false; }
}

let settings = loadSettings();

function readSettingsForm() {
  return { url: $("sUrl").value.trim(), key: $("sKey").value.trim() };
}

// Returns an error message, or "" if the values look fine
function checkSettings(s) {
  if (!s.url || !s.key) return "Fill in both the script URL and the key.";
  if (!s.url.startsWith("https://script.google.com/") || !s.url.endsWith("/exec")) {
    return "The URL should start with https://script.google.com/ and end with /exec.";
  }
  return "";
}

function setSettingsMsg(text, isError) {
  const el = $("sMsg");
  el.textContent = text;
  el.style.color = isError ? "var(--danger)" : "var(--c-study)";
}

function openSettings() {
  $("sUrl").value = settings ? settings.url : "";
  $("sKey").value = settings ? settings.key : "";
  setSettingsMsg("", false);
  $("settingsOverlay").hidden = false;
  $("sUrl").focus();
}
function closeSettings() { $("settingsOverlay").hidden = true; }

async function testConnection() {
  const s = readSettingsForm();
  const problem = checkSettings(s);
  if (problem) return setSettingsMsg(problem, true);

  setSettingsMsg("Testing…", false);
  try {
    const response = await fetch(s.url + "?key=" + encodeURIComponent(s.key));
    const data = await response.json();
    if (data.ok) {
      setSettingsMsg("Connected ✓ " + data.events.length + " event(s) found.", false);
    } else {
      setSettingsMsg("Script answered: " + data.error, true);
    }
  } catch (err) {
    setSettingsMsg("Couldn't reach the script. Check the URL and that it's deployed for 'Anyone'.", true);
  }
}

$("settingsForm").addEventListener("submit", e => {
  e.preventDefault();
  const s = readSettingsForm();
  const problem = checkSettings(s);
  if (problem) return setSettingsMsg(problem, true);
  settings = s;
  if (!saveSettings(s)) return setSettingsMsg("Couldn't save in this browser (storage blocked).", true);
  closeSettings();
  loadFromServer();
});

$("settingsBtn").onclick = openSettings;
$("sTestBtn").onclick = testConnection;
$("sCancelBtn").onclick = closeSettings;
$("settingsOverlay").addEventListener("click", e => { if (e.target === $("settingsOverlay")) closeSettings(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("settingsOverlay").hidden) closeSettings(); });

// ===== Load from the script =====
// state: "loading" | "loaded" | "error"
function showStatus(state, text) {
  const box = $("status");
  const btn = $("statusBtn");

  $("statusText").textContent = text;
  box.classList.toggle("loading", state === "loading");
  box.classList.toggle("bad", state === "error");
  box.hidden = false;

  if (state === "loaded") {
    btn.textContent = "Refresh";
    btn.onclick = loadFromServer;
    btn.hidden = false;
  } else if (state === "error") {
    btn.textContent = "Open settings";
    btn.onclick = openSettings;
    btn.hidden = false;
  } else {
    btn.hidden = true;            // no button while loading
  }
}

// "4:12 pm"
function nowText() {
  return new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toLowerCase();
}

async function loadFromServer() {
  showStatus("loading", "Loading your timetable…");
  try {
    const data = await apiGet();
    events = data.events;
    showStatus("loaded", "Synced at " + nowText());
  } catch (err) {
    showStatus("error", err.message);
  }
  render();
}


// ===== 9. Start =====
renderLegend();
render();
if (settings === null) {
    openSettings();
}
else{
    loadFromServer();
}
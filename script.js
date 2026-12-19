const STORAGE_KEY = "studentTimetable.events.v1";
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
function loadEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveEvents() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); } catch { /* still works in memory */ }
}
 
// ===== 4. App state =====
const today = new Date();
let viewMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedKey = toKey(today);
let editingId = null;
let events = loadEvents();
 
// First visit: add a few clearly-marked example events so the calendar isn't empty.
if (events === null) {
  const k = n => toKey(addDays(today, n));
  events = [
    { title: "Data Structures lecture", date: k(0), start: "09:00", end: "10:00", category: "class", note: "LT-2" },
    { title: "DBMS lab", date: k(0), start: "11:00", end: "13:00", category: "class", note: "Lab 4" },
    { title: "Group study: OS", date: k(0), start: "12:30", end: "14:00", category: "study", note: "Library" },
    { title: "Maths quiz", date: k(2), start: "10:00", end: "10:45", category: "exam", note: "Unit 3" },
    { title: "Java assignment due", date: k(3), start: "23:00", end: "23:59", category: "assignment", note: "" },
    { title: "Coding club meetup", date: k(5), start: "17:00", end: "18:30", category: "other", note: "" }
  ].map((e, i) => ({ ...e, id: "ex" + i, example: true }));
  saveEvents();
}
 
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
  $("clearExamples").hidden = !events.some(e => e.example);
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
  const ex = e.example ? `<span class="tag ex">Example</span>` : "";
  return `<li class="item cat-${e.category}">
    <div class="time">${fmtTime(e.start)}<br>${fmtTime(e.end)}</div>
    <div>
      <div class="title">${escapeHtml(e.title)}</div>
      <div class="meta"><span class="tag">${CATEGORIES[e.category]}</span>${e.note ? escapeHtml(e.note) : ""}${ex}${clash}</div>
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
 
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const data = {
    title: $("fTitle").value.trim(),
    date: $("fDate").value,
    start: $("fStart").value,
    end: $("fEnd").value,
    category: $("fCat").value,
    note: $("fNote").value.trim()
  };
  // Validation
  if (!data.title) return showError("Give the event a title.");
  if (!data.date) return showError("Pick a date.");
  if (!data.start || !data.end) return showError("Set both a start and an end time.");
  if (toMinutes(data.end) <= toMinutes(data.start)) return showError("End time must be after the start time.");
 
  if (editingId) {
    const old = events.find(x => x.id === editingId);
    Object.assign(old, data, { example: false });
  } else {
    events.push({ ...data, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) });
  }
  saveEvents();
  selectedKey = data.date;
  const d = fromKey(data.date);
  viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  closeForm();
  render();
});
function showError(msg) { $("fError").textContent = msg; }
 
// Delete needs a second click to confirm (browser confirm() dialogs are blocked here).
$("deleteBtn").addEventListener("click", () => {
  const btn = $("deleteBtn");
  if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Click again to delete"; return; }
  events = events.filter(x => x.id !== editingId);
  saveEvents(); closeForm(); render();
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
$("clearExamples").onclick = () => { events = events.filter(e => !e.example); saveEvents(); render(); };
 
// ===== 9. Start =====
renderLegend();
render();
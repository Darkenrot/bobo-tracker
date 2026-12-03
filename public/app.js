const TZ = "Europe/Warsaw";
const labels = {
  feeding: "Jedzenie", sleep: "Sen", diaper: "Pielucha", pumping: "Odciąganie",
  freezing: "Zamrożenie", thawing: "Rozmrożenie", tummy_time: "Brzuszek"
};
const icons = { feeding: "🍼", sleep: "☁️", diaper: "🧷", pumping: "🤱", freezing: "🧊", thawing: "🫧", tummy_time: "🌿" };
const tones = { feeding: "tone-peach", sleep: "tone-lavender", diaper: "tone-yellow", pumping: "tone-sage", tummy_time: "tone-sage" };
const state = { view: "day", date: todayWarsaw(), summary: null, activities: [], freezer: null, filter: "all", selectedBag: null };
const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modalRoot");
let toastTimer;

function todayWarsaw() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function dateShift(date, amount) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}
function dateTimeLocal(date = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return parts.replace(" ", "T");
}
function inputToIso(value) {
  // The chosen wall-clock time is interpreted in the caregiver's device time zone.
  return new Date(value).toISOString();
}
function timeOf(iso) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pl-PL", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
function dateTimeLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const same = dateKey(d) === state.date;
  return `${same ? "" : new Intl.DateTimeFormat("pl-PL", { timeZone: TZ, day: "numeric", month: "short" }).format(d) + " · "}${timeOf(iso)}`;
}
function activityTimeLabel(item) {
  if (item.kind === "freezing") return formatShortDate(item.details.frozenOn);
  if (item.kind === "thawing") return formatShortDate(item.occurredAt.slice(0, 10));
  return timeOf(item.occurredAt);
}
function dateKey(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function humanDate(date, options = { weekday: "long", day: "numeric", month: "long" }) {
  const value = new Date(date + "T12:00:00Z");
  return new Intl.DateTimeFormat("pl-PL", { ...options, timeZone: "UTC" }).format(value);
}
function durationText(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function showToast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
async function request(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...options.headers } });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Nie udało się wykonać tej czynności.");
  return data;
}
function formData(kind, data = {}) {
  const details = data.details || {};
  const time = data.occurredAt ? dateTimeLocal(new Date(data.occurredAt)) : dateTimeLocal();
  const note = escapeHtml(data.note || "");
  const field = (label, input) => `<div class="field"><label>${label}</label>${input}</div>`;
  let specific = "";
  switch (kind) {
    case "feeding":
      specific = field("Ilość mleka", `<input name="amountMl" type="number" min="1" step="1" inputmode="numeric" placeholder="np. 90" value="${details.amountMl ?? ""}" required>`);
      break;
    case "sleep":
      specific = `<div class="field-row"><div class="field"><label>Początek</label><input name="occurredAt" type="datetime-local" value="${time}" required></div><div class="field"><label>Koniec</label><input name="endedAt" type="datetime-local" value="${data.endedAt ? dateTimeLocal(new Date(data.endedAt)) : ""}" required></div></div><p class="form-hint" id="sleepDuration"></p>`;
      break;
    case "diaper":
      specific = field("Rodzaj pieluchy", `<select name="diaperType" required><option value="">Wybierz…</option><option value="pee" ${details.diaperType === "pee" ? "selected" : ""}>Siku</option><option value="poop" ${details.diaperType === "poop" ? "selected" : ""}>Kupa</option><option value="mixed" ${details.diaperType === "mixed" ? "selected" : ""}>Mix</option></select>`);
      break;
    case "pumping":
      specific = `<div class="field"><span class="field-label">Strona piersi</span><div class="segmented" role="group" aria-label="Strona piersi"><button type="button" data-side="left" class="${(details.side || "left") === "left" ? "selected" : ""}">Lewa</button><button type="button" data-side="right" class="${details.side === "right" ? "selected" : ""}">Prawa</button><button type="button" data-side="both" class="${details.side === "both" ? "selected" : ""}">Obie</button></div><input type="hidden" name="side" value="${details.side || "left"}"></div><div class="field-row" id="pumpingAmounts"></div>`;
      break;
    case "freezing":
      specific = `<div class="field-row"><div class="field"><label>Data zamrożenia</label><input name="frozenOn" type="date" value="${details.frozenOn || state.date}" required></div><div class="field"><label>Ilość w woreczku</label><input name="amountMl" type="number" min="1" step="1" inputmode="numeric" value="${details.amountMl ?? ""}" placeholder="ml" required></div></div>`;
      break;
    case "thawing":
      specific = `<div class="field"><label>Data rozmrożenia</label><input name="thawedOn" type="date" value="${data.occurredAt ? data.occurredAt.slice(0,10) : state.date}" required></div><div class="field"><label>Woreczek</label><select name="bagKey" required><option value="">Wybierz woreczek…</option>${(state.freezer?.bags || []).map((bag) => {
        const key = `${bag.frozenOn}| ${bag.amountMl}`;
        const chosen = details.frozenOn === bag.frozenOn && details.amountMl === bag.amountMl;
        return `<option value="${escapeHtml(key)}" ${chosen ? "selected" : ""}>${bag.amountMl} ml · ${escapeHtml(formatShortDate(bag.frozenOn))}</option>`;
      }).join("")}</select></div>`;
      break;
    case "tummy_time":
      specific = field("Długość sesji", `<input name="durationMinutes" type="number" min="1" step="1" inputmode="numeric" placeholder="np. 5" value="${details.durationMinutes ?? ""}" required>`);
      break;
  }
  const timeField = kind === "sleep" || kind === "freezing" || kind === "thawing" ? "" : field("Godzina", `<input name="occurredAt" type="datetime-local" value="${time}" required>`);
  return `<form id="activityForm" class="form-grid" data-kind="${kind}" data-id="${data.id || ""}">${timeField}${specific}${field("Notatka (opcjonalnie)", `<textarea name="note" maxlength="1000" placeholder="Dodaj krótką notatkę…">${note}</textarea>`)}<div class="form-error" id="formError" hidden></div><div class="form-actions"><button class="primary-add" type="submit">${data.id ? "Zapisz zmiany" : "Zapisz aktywność"}</button></div></form>`;
}
function formatShortDate(value) {
  return new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(value + "T12:00:00Z"));
}
function openPicker() {
  const kinds = ["feeding", "sleep", "diaper", "pumping", "freezing", "tummy_time"];
  modal(`<div class="modal-head"><h2>Dodaj aktywność</h2><button class="close-button" data-close aria-label="Zamknij">×</button></div><div class="category-picker">${kinds.map((kind) => `<button class="category-choice" data-create-kind="${kind}" type="button"><span>${icons[kind]}</span><small>${labels[kind]}</small></button>`).join("")}</div>`);
  modalRoot.querySelectorAll("[data-create-kind]").forEach((button) => button.addEventListener("click", () => openForm(button.dataset.createKind)));
}
function modal(content) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-backdrop><section class="modal" role="dialog" aria-modal="true">${content}</section></div>`;
  modalRoot.querySelector("[data-backdrop]").addEventListener("click", (event) => {
    if (event.target.matches("[data-backdrop]")) closeModal();
  });
  modalRoot.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", closeModal));
}
function closeModal() { modalRoot.innerHTML = ""; }
function openForm(kind, activity = null) {
  modal(`<div class="modal-head"><h2>${activity ? "Edytuj" : "Dodaj"} · ${labels[kind]}</h2><button class="close-button" data-close aria-label="Zamknij">×</button></div>${formData(kind, activity || {})}`);
  const form = document.querySelector("#activityForm");
  if (kind === "pumping") renderPumpingFields(form, activity?.details || {});
  form.querySelectorAll("[data-side]").forEach((button) => button.addEventListener("click", () => {
    form.querySelector('input[name="side"]').value = button.dataset.side;
    form.querySelectorAll("[data-side]").forEach((b) => b.classList.toggle("selected", b === button));
    renderPumpingFields(form, {});
  }));
  form.querySelector('input[name="occurredAt"]')?.addEventListener("input", updateSleepDuration);
  form.querySelector('input[name="endedAt"]')?.addEventListener("input", updateSleepDuration);
  form.addEventListener("submit", submitActivity);
  updateSleepDuration();
}
function renderPumpingFields(form, values = {}) {
  const side = form.querySelector('input[name="side"]').value;
  const container = form.querySelector("#pumpingAmounts");
  const input = (name, label, value) => `<div class="field"><label>${label} · ml</label><input name="${name}" type="number" min="1" step="1" inputmode="numeric" value="${value ?? ""}" placeholder="ml" required></div>`;
  container.innerHTML = side === "both"
    ? input("leftMl", "Lewa", values.leftMl) + input("rightMl", "Prawa", values.rightMl)
    : input(side === "left" ? "leftMl" : "rightMl", side === "left" ? "Lewa" : "Prawa", side === "left" ? values.leftMl : values.rightMl);
}
function updateSleepDuration() {
  const form = document.querySelector("#activityForm[data-kind='sleep']");
  if (!form) return;
  const start = new Date(form.elements.occurredAt.value), end = new Date(form.elements.endedAt.value);
  const text = Number.isFinite(+start) && Number.isFinite(+end) && end > start ? `Czas trwania: ${durationText(Math.round((end - start) / 60000))}` : "";
  const hint = form.querySelector("#sleepDuration");
  if (hint) hint.textContent = text;
}
async function submitActivity(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const kind = form.dataset.kind;
  let occurredAt = values.get("occurredAt");
  const inputDate = (name) => values.get(name);
  if (kind === "freezing") occurredAt = `${inputDate("frozenOn")}T12:00`;
  if (kind === "thawing") occurredAt = `${inputDate("thawedOn")}T12:00`;
  const input = { kind, occurredAt: inputToIso(occurredAt), note: values.get("note") || null, details: {} };
  if (kind === "sleep") input.endedAt = inputToIso(values.get("endedAt"));
  if (kind === "feeding") input.details.amountMl = Number(values.get("amountMl"));
  if (kind === "diaper") input.details.diaperType = values.get("diaperType");
  if (kind === "pumping") {
    input.details.side = values.get("side");
    if (input.details.side !== "right") input.details.leftMl = Number(values.get("leftMl"));
    if (input.details.side !== "left") input.details.rightMl = Number(values.get("rightMl"));
  }
  if (kind === "freezing") { input.details.frozenOn = inputDate("frozenOn"); input.details.amountMl = Number(values.get("amountMl")); }
  if (kind === "thawing") {
    const [frozenOn, amount] = String(values.get("bagKey")).split("| ");
    input.details.frozenOn = frozenOn; input.details.amountMl = Number(amount);
  }
  if (kind === "tummy_time") input.details.durationMinutes = Number(values.get("durationMinutes"));
  const error = form.querySelector("#formError");
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true; submit.textContent = "Zapisywanie…";
  try {
    await request(form.dataset.id ? `/api/activities/${form.dataset.id}` : "/api/activities", {
      method: form.dataset.id ? "PUT" : "POST", body: JSON.stringify(input)
    });
    closeModal();
    state.view = kind === "freezing" || kind === "thawing" ? "freezer" : state.view;
    document.querySelectorAll(".nav-button").forEach((button)=>button.classList.toggle("active",button.dataset.view===state.view));
    await refresh();
    showToast(form.dataset.id ? "Zapisano zmiany" : "Aktywność dodana");
  } catch (e) {
    error.hidden = false; error.textContent = e.message;
    submit.disabled = false; submit.textContent = form.dataset.id ? "Zapisz zmiany" : "Zapisz aktywność";
  }
}
function activityValue(item) {
  const d = item.details || {};
  switch (item.kind) {
    case "feeding": return `${d.amountMl} ml`;
    case "sleep": return durationText(Math.max(0, Math.round((new Date(item.endedAt) - new Date(item.occurredAt)) / 60000)));
    case "diaper": return ({ pee: "Siku", poop: "Kupa", mixed: "Mix" })[d.diaperType] || "Pielucha";
    case "pumping": return d.side === "both" ? `L ${d.leftMl} · P ${d.rightMl} ml` : `${d.side === "left" ? "Lewa" : "Prawa"} · ${d.leftMl || d.rightMl} ml`;
    case "freezing": return `${d.amountMl} ml · ${formatShortDate(d.frozenOn)}`;
    case "thawing": return `${d.amountMl} ml · woreczek ${formatShortDate(d.frozenOn)}`;
    case "tummy_time": return durationText(d.durationMinutes);
    default: return "";
  }
}
function formatMetric(kind, totals) {
  switch (kind) {
    case "feeding": return `${totals.feedingMl} ml`;
    case "sleep": return durationText(totals.sleepMinutes);
    case "diaper": return `${totals.diapers}`;
    case "pumping": return `${totals.pumpingMl} ml`;
    case "freezing": return `${totals.frozenMl} ml`;
    case "thawing": return `${totals.thawedMl} ml`;
    case "tummy_time": return durationText(totals.tummyMinutes);
  }
}
function cardLine(item) {
  if (!item) return "Jeszcze dziś";
  return `${dateTimeLabel(item.occurredAt)} · ${activityValue(item)}`;
}
function renderDay() {
  const summary = state.summary;
  if (!summary) return renderError("Nie udało się pobrać danych.");
  const kinds = ["feeding", "sleep", "diaper", "pumping"];
  const dateTitle = humanDate(state.date);
  const isToday = state.date === todayWarsaw();
  const carousel = kinds.map((kind) => {
    const last = summary.last[kind];
    const total = formatMetric(kind, summary.totals);
    const subtitle = last ? cardLine(last) : "Brak wpisu w historii";
    return `<article class="activity-card ${tones[kind]}" data-card-kind="${kind}">
      <div class="card-top"><div class="card-title"><span class="card-icon">${icons[kind]}</span>${labels[kind].toUpperCase()}</div>${last ? `<button class="card-edit" data-edit="${last.id}" aria-label="Edytuj ostatni wpis">↗</button>` : ""}</div>
      <p class="card-last">${escapeHtml(subtitle)}</p><p class="card-sub">${kind === "pumping" ? `Lewa ${summary.totals.pumpingLeftMl} · Prawa ${summary.totals.pumpingRightMl} ml dziś` : "Ostatni wpis · podsumowanie dnia"}</p>
      <div class="card-total">Dzisiaj <strong>${escapeHtml(total)}</strong></div>
    </article>`;
  }).join("");
  const recent = state.activities.slice(0, 5);
  app.innerHTML = `<div class="page-heading"><div><div class="eyebrow">${isToday ? "Podsumowanie dnia" : "Historia dnia"}</div><h1>${escapeHtml(dateTitle)}</h1></div><div class="date-arrows"><button class="icon-button" data-shift="-1" aria-label="Poprzedni dzień">‹</button><button class="icon-button" data-shift="1" aria-label="Następny dzień" ${isToday ? "disabled" : ""}>›</button></div></div>
  <div class="section-label"><span>Ostatnie aktywności</span><span class="hint">Przesuń kartę</span></div>
  <div class="carousel" id="activityCarousel">${carousel}</div><div class="carousel-dots" id="carouselDots">${kinds.map((_,i)=>`<i class="${i===0?"active":""}"></i>`).join("")}</div>
  <div class="quick-grid">${["feeding","sleep","diaper","pumping","freezing","tummy_time"].map((kind)=>`<button class="quick-add" data-create-kind="${kind}"><span class="emoji">${icons[kind]}</span><small>${kind === "freezing" ? "Zamroź" : labels[kind]}</small></button>`).join("")}</div>
  <div class="section-label"><span>Ostatnie wpisy</span><button class="text-button" data-view="history">Zobacz wszystkie</button></div>
  ${recent.length ? `<div class="recent-list">${recent.map((item)=>`<div class="recent-row"><span class="recent-icon">${icons[item.kind]}</span><div class="recent-copy"><div class="recent-title">${labels[item.kind]}</div><div class="recent-meta">${escapeHtml(activityValue(item))}${item.note ? ` · ${escapeHtml(item.note)}` : ""}</div></div><span class="recent-time">${activityTimeLabel(item)}</span></div>`).join("")}</div>` : empty("🪴", "Spokojny początek dnia", "Dodaj pierwszą aktywność, aby zobaczyć podsumowanie.")}
  <button class="primary-add" data-open-picker><span>＋</span> Dodaj aktywność</button>`;
  bindCommon();
  document.querySelectorAll("[data-shift]").forEach((button)=>button.addEventListener("click",()=>changeDate(Number(button.dataset.shift))));
  document.querySelector("[data-open-picker]")?.addEventListener("click", openPicker);
  document.querySelectorAll("[data-edit]").forEach((button)=>button.addEventListener("click",()=>editActivity(button.dataset.edit)));
  document.querySelectorAll("[data-card-kind]").forEach((card)=>card.addEventListener("click",(event)=>{if(event.target.closest("button"))return;const kind=card.dataset.cardKind; if(state.summary.last[kind]) editActivity(state.summary.last[kind].id);}));
  const carouselEl = document.querySelector("#activityCarousel");
  carouselEl?.addEventListener("scroll",()=>{ const index=Math.round(carouselEl.scrollLeft/(carouselEl.querySelector(".activity-card")?.offsetWidth+12||1)); document.querySelectorAll("#carouselDots i").forEach((dot,i)=>dot.classList.toggle("active",i===index)); },{passive:true});
}
function renderHistory() {
  const items = state.activities.filter((item)=>state.filter==="all"||item.kind===state.filter);
  app.innerHTML = `<div class="view-head"><div><div class="eyebrow">Przegląd aktywności</div><h1>Historia</h1></div><select class="filter-select" id="kindFilter" aria-label="Filtr kategorii"><option value="all">Wszystko</option>${Object.keys(labels).map((kind)=>`<option value="${kind}" ${state.filter===kind?"selected":""}>${labels[kind]}</option>`).join("")}</select></div>
  <div class="history-date"><button class="icon-button" data-shift="-1" aria-label="Poprzedni dzień">‹</button><strong>${escapeHtml(humanDate(state.date))}</strong><button class="icon-button" data-shift="1" aria-label="Następny dzień" ${state.date===todayWarsaw()?"disabled":""}>›</button></div>
  ${items.length ? `<div class="history-list">${items.map((item)=>`<article class="history-item"><span class="recent-icon">${icons[item.kind]}</span><div class="history-info"><strong>${labels[item.kind]} · ${escapeHtml(activityValue(item))}</strong><span>${activityTimeLabel(item)}${item.kind==="sleep"?`–${timeOf(item.endedAt)}`:""}${item.note?` · ${escapeHtml(item.note)}`:""}</span></div><div class="action-menu"><button class="small-action" data-edit="${item.id}" aria-label="Edytuj">✎</button><button class="small-action delete" data-delete="${item.id}" aria-label="Usuń">×</button></div></article>`).join("")}</div>` : empty("🗓️", "Brak wpisów", "Wybierz inny dzień albo dodaj aktywność.")}
  <button class="primary-add" data-open-picker><span>＋</span> Dodaj aktywność</button>`;
  bindCommon();
  document.querySelector("#kindFilter").addEventListener("change",(event)=>{state.filter=event.target.value;renderHistory();});
  document.querySelectorAll("[data-shift]").forEach((button)=>button.addEventListener("click",()=>changeDate(Number(button.dataset.shift))));
  document.querySelector("[data-open-picker]")?.addEventListener("click",openPicker);
  document.querySelectorAll("[data-edit]").forEach((button)=>button.addEventListener("click",()=>editActivity(button.dataset.edit)));
  document.querySelectorAll("[data-delete]").forEach((button)=>button.addEventListener("click",()=>deleteActivity(button.dataset.delete)));
}
function renderFreezer() {
  const freezer = state.freezer;
  if (!freezer) return renderError("Nie udało się pobrać zapasu.");
  app.innerHTML = `<div class="view-head"><div><div class="eyebrow">Mleko w zamrażarce</div><h1>Zapas</h1></div></div>
  <section class="freezer-hero"><div class="eyebrow">Dostępne woreczki</div><div class="freezer-amount"><strong>${freezer.totalMl}</strong><span>ml · ${freezer.bagCount} ${freezer.bagCount===1?"woreczek":"woreczków"}</span></div><button class="primary-add" data-create-kind="freezing"><span>＋</span> Zamroź woreczek</button></section>
  <div class="section-label"><span>W zamrażarce</span><span class="hint">Rozmrażanie całego woreczka</span></div>
  ${freezer.bags.length ? `<div class="bag-list">${freezer.bags.map((bag)=>`<label class="bag-card"><input class="bag-check" type="radio" name="selectedBag" value="${escapeHtml(bag.frozenOn)}|${bag.amountMl}" ${state.selectedBag===`${bag.frozenOn}|${bag.amountMl}`?"checked":""}><span class="bag-copy"><strong>${bag.amountMl} ml</strong><small>Zamrożono ${escapeHtml(formatShortDate(bag.frozenOn))}</small></span><span>›</span></label>`).join("")}</div><button class="primary-add" id="thawButton" ${state.selectedBag?"":"disabled"}><span>↗</span> Rozmroź wybrany woreczek</button>` : empty("❄️", "Zamrażarka jest pusta", "Dodaj woreczek po odciągnięciu mleka.")}
  ${freezer.history.length ? `<div class="section-label"><span>Ostatnie rozmrożenia</span></div><div class="bag-list">${freezer.history.slice(0,8).map((bag)=>`<div class="bag-card"><span class="recent-icon">🫧</span><span class="bag-copy"><strong>${bag.amountMl} ml · rozmrożono ${escapeHtml(formatShortDate(bag.thawedOn))}</strong><small>Woreczek z ${escapeHtml(formatShortDate(bag.frozenOn))}</small></span></div>`).join("")}</div>`:""}`;
  bindCommon();
  document.querySelectorAll('input[name="selectedBag"]').forEach((radio)=>radio.addEventListener("change",()=>{state.selectedBag=radio.value;const btn=document.querySelector("#thawButton");if(btn)btn.disabled=false;}));
  document.querySelector("#thawButton")?.addEventListener("click",()=>{
    if(!state.selectedBag)return;
    const [frozenOn, amount] = state.selectedBag.split("|");
    openForm("thawing",{details:{frozenOn,amountMl:Number(amount)}});
  });
}
function empty(emoji,title,message) {
  return `<div class="empty-state"><div class="empty-emoji">${emoji}</div><strong>${title}</strong><p>${message}</p></div>`;
}
function renderError(message) {
  app.innerHTML = `<div class="empty-state"><div class="empty-emoji">🌐</div><strong>Brak połączenia</strong><p>${escapeHtml(message)} Sprawdź internet i spróbuj ponownie.</p><button class="secondary-button" id="retry">Spróbuj ponownie</button></div>`;
  document.querySelector("#retry")?.addEventListener("click",refresh);
}
function bindCommon() {
  document.querySelectorAll("[data-create-kind]").forEach((button)=>button.addEventListener("click",()=>openForm(button.dataset.createKind)));
  document.querySelectorAll("[data-view='history']").forEach((button)=>button.addEventListener("click",()=>setView("history")));
}
async function editActivity(id) {
  try {
    const item = state.activities.find((activity)=>activity.id===id) || Object.values(state.summary?.last||{}).find((activity)=>activity?.id===id);
    if (!item) {
      const result = await request(`/api/activities?date=${state.date}`);
      const found = result.activities.find((activity)=>activity.id===id);
      if (found) openForm(found.kind,found);
      return;
    }
    openForm(item.kind,item);
  } catch(e) { showToast(e.message); }
}
async function deleteActivity(id) {
  if (!confirm("Usunąć ten wpis?")) return;
  try { await request(`/api/activities/${id}`,{method:"DELETE"}); await refresh(); showToast("Wpis usunięty"); }
  catch(e) { showToast(e.message); }
}
async function refresh() {
  app.innerHTML = `<section class="loading-state"><div class="loader"></div><p>Ładujemy dane…</p></section>`;
  try {
    if (state.view==="freezer") {
      state.freezer = await request("/api/freezer");
      renderFreezer(); return;
    }
    const [summary,activities] = await Promise.all([
      request(`/api/summary?date=${state.date}`),
      request(`/api/activities?date=${state.date}`)
    ]);
    state.summary=summary;
    state.activities=activities.activities;
    state.view==="history" ? renderHistory() : renderDay();
  } catch(e) { renderError(e.message); }
}
function changeDate(delta) {
  const target=dateShift(state.date,delta);
  if(target>todayWarsaw())return;
  state.date=target; state.selectedBag=null; refresh();
}
function setView(view) {
  state.view=view;
  document.querySelectorAll(".nav-button").forEach((button)=>button.classList.toggle("active",button.dataset.view===view));
  refresh();
}
document.querySelectorAll(".nav-button").forEach((button)=>button.addEventListener("click",()=>setView(button.dataset.view)));
document.querySelector("#todayButton").addEventListener("click",()=>{state.date=todayWarsaw();state.view="day";setView("day");});
document.addEventListener("keydown",(event)=>{if(event.key==="Escape")closeModal();});
window.addEventListener("online",()=>{refresh();showToast("Połączenie przywrócone");});
window.addEventListener("offline",()=>showToast("Brak internetu — dane wymagają połączenia"));
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
refresh();


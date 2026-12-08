/*
 * Climate Manager – Cronotermostato (elenco fasce)
 * Card per Home Assistant: per ogni giorno un elenco di fasce orarie (inizio/fine)
 * modificabili direttamente, invece dei cavalieri. Salva con il servizio
 * climate_manager.set_schedule.
 */
const CM_VERSION = "1.3.1";
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const I18N = {
  it: {
    days: { mon: "Lun", tue: "Mar", wed: "Mer", thu: "Gio", fri: "Ven", sat: "Sab", sun: "Dom" },
    daysLong: { mon: "Lunedì", tue: "Martedì", wed: "Mercoledì", thu: "Giovedì", fri: "Venerdì", sat: "Sabato", sun: "Domenica" },
    comfort: "Comfort", eco: "Ridotta", inSlot: "In fascia", outSlot: "Fuori fascia",
    save: "Salva", undo: "Annulla", saved: "Programma salvato", unsaved: "Modifiche non salvate",
    copy: "Copia su…", copyTo: "Copia {day} su:", apply: "Applica", weekdays: "Lun–Ven", all: "Tutti",
    allOn: "Tutto il giorno", allOff: "Svuota giorno", week: "Settimana",
    notAuto: "Il termostato non è in Auto: il programma vale solo in modalità Auto.", toAuto: "Passa ad Auto",
    blocked: "Programma bloccato da calendario", missing: "Entità non trovata", noSchedule: "Questa entità non è un termostato Climate Manager",
    error: "Errore nel salvataggio",
    winter: "Clima Inverno", summer: "Clima Estate", seasonTip: "Sorgente del termostato: si cambia dal selettore Sorgente",
    addSlot: "Aggiungi fascia", noSlots: "Nessuna fascia per questo giorno", also: "anche: ",
    wholeDay: "Tutto il giorno", overnight: "Continua il giorno dopo",
  },
  en: {
    days: { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" },
    daysLong: { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" },
    comfort: "Comfort", eco: "Eco", inSlot: "In slot", outSlot: "Outside slot",
    save: "Save", undo: "Undo", saved: "Schedule saved", unsaved: "Unsaved changes",
    copy: "Copy to…", copyTo: "Copy {day} to:", apply: "Apply", weekdays: "Mon–Fri", all: "All",
    allOn: "All day", allOff: "Clear day", week: "Week",
    notAuto: "The thermostat is not in Auto: the schedule only applies in Auto mode.", toAuto: "Switch to Auto",
    blocked: "Schedule blocked by calendar", missing: "Entity not found", noSchedule: "This entity is not a Climate Manager thermostat",
    error: "Save failed",
    winter: "AC winter", summer: "AC summer", seasonTip: "Thermostat source: change it with the Source selector",
    addSlot: "Add time slot", noSlots: "No time slots for this day", also: "also: ",
    wholeDay: "All day", overnight: "Continues into the next day",
  },
};

/* ---------- utilità orari / fasce ---------- */
const toMin = (v) => {
  const [h, m] = String(v).split(":").map(Number);
  return h * 60 + (m || 0);
};
const fmt = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const uid = () => Math.random().toString(36).slice(2, 9);

/* Una fascia "grezza" (dal backend) -> oggetto interno con giorni come Set e un id stabile. */
function normalizeSlots(raw) {
  return (raw || [])
    .map((s) => ({
      id: uid(),
      days: new Set((s.days || []).map((d) => DAYS.indexOf(d)).filter((i) => i >= 0)),
      start: s.start,
      end: s.end,
    }))
    .filter((s) => s.days.size && s.start && s.end);
}

/* Inverso: dall'elenco interno al formato atteso dal servizio climate_manager.set_schedule. */
function denormalizeSlots(slots) {
  return slots
    .filter((s) => s.days.size)
    .map((s) => ({ days: DAYS.filter((_, i) => s.days.has(i)), start: s.start, end: s.end }));
}

function cloneSlots(slots) {
  return slots.map((s) => ({ id: s.id, days: new Set(s.days), start: s.start, end: s.end }));
}

/* Firma canonica (ordine indipendente) per capire se ci sono modifiche non salvate. */
function slotsSignature(slots) {
  const arr = denormalizeSlots(slots).map((s) => ({ days: s.days, start: s.start, end: s.end }));
  arr.sort((a, b) => a.start.localeCompare(b.start) || a.days.join(",").localeCompare(b.days.join(",")));
  return JSON.stringify(arr);
}

/* ---------- card ---------- */
class ClimateManagerScheduleCard extends HTMLElement {
  static getStubConfig(hass) {
    const id = Object.keys(hass.states).find(
      (e) => e.startsWith("climate.") && Array.isArray(hass.states[e].attributes.schedule)
    );
    return { entity: id || "" };
  }

  setConfig(config) {
    if (!config.entity) throw new Error("Specifica 'entity' (climate.xxx)");
    this._config = { show_week: true, ...config };
    this._slots = [];
    this._savedSlots = [];
    this._savedSig = slotsSignature([]);
    this._sig = null;
    this._dirty = false;
    this._copyOpen = false;
    this._copyTargets = new Set();
    this._msg = "";
    const jsDay = new Date().getDay();
    this._day = this._day ?? (jsDay + 6) % 7;
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass.states[this._config?.entity];
    const sched = st?.attributes?.schedule;
    if (Array.isArray(sched)) {
      const sig = JSON.stringify(sched);
      if (sig !== this._sig && !this._dirty && !this._saving) {
        this._sig = sig;
        this._slots = normalizeSlots(sched);
        this._savedSlots = cloneSlots(this._slots);
        this._savedSig = slotsSignature(this._slots);
      }
    }
    this._render();
  }

  getCardSize() { return this._config?.show_week ? 6 : 4; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  get _t() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").toLowerCase();
    return lang.startsWith("it") ? I18N.it : I18N.en;
  }

  _daySlots() {
    return this._slots.filter((s) => s.days.has(this._day)).sort((a, b) => a.start.localeCompare(b.start));
  }

  /* segmenti [inizio,fine] in minuti per la barra settimanale, gestendo mezzanotte e "tutto il giorno" */
  _daySegments(wd) {
    const segs = [];
    this._slots.forEach((s) => {
      if (!s.days.has(wd)) return;
      const a = toMin(s.start), b = toMin(s.end);
      if (a === b) segs.push([0, 1440]);
      else if (a < b) segs.push([a, b]);
      else { segs.push([a, 1440]); segs.push([0, b]); }
    });
    segs.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const seg of segs) {
      const last = merged[merged.length - 1];
      if (last && seg[0] <= last[1]) last[1] = Math.max(last[1], seg[1]);
      else merged.push(seg.slice());
    }
    return merged;
  }

  /* ---------- rendering ---------- */
  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const t = this._t;
    const st = this._hass.states[this._config.entity];
    const body = this.shadowRoot.getElementById("body");
    const err = this.shadowRoot.getElementById("err");
    if (!st || !Array.isArray(st.attributes.schedule)) {
      body.hidden = true;
      err.hidden = false;
      err.textContent = !st ? `${t.missing}: ${this._config.entity}` : t.noSchedule;
      return;
    }
    body.hidden = false;
    err.hidden = true;
    this._renderHeader(st);
    this._renderTabs();
    this._renderSlotList();
    this._renderWeek();
    this._renderFooter();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        <div class="err" id="err" hidden></div>
        <div id="body">
          <div class="head">
            <div class="title"><ha-icon icon="mdi:calendar-clock"></ha-icon><span id="name"></span></div>
            <div class="info" id="info"></div>
          </div>
          <div class="warn" id="warn" hidden></div>
          <div class="tabs" id="tabs"></div>
          <div class="dayname" id="dayname"></div>
          <div class="slotlist" id="slotlist"></div>
          <button class="btn ghost addslot" id="addslot"><ha-icon icon="mdi:plus"></ha-icon><span></span></button>
          <div class="legend" id="legend"></div>
          <div class="tools">
            <button class="btn ghost" id="copy"><ha-icon icon="mdi:content-copy"></ha-icon><span></span></button>
            <button class="btn ghost" id="allon"><ha-icon icon="mdi:calendar-check"></ha-icon><span></span></button>
            <button class="btn ghost" id="alloff"><ha-icon icon="mdi:calendar-remove"></ha-icon><span></span></button>
          </div>
          <div class="copypanel" id="copypanel" hidden></div>
          <div class="week" id="week"></div>
          <div class="foot">
            <span class="msg" id="msg"></span>
            <button class="btn ghost" id="undo"></button>
            <button class="btn primary" id="save"></button>
          </div>
        </div>
      </ha-card>`;
    const $ = (id) => this.shadowRoot.getElementById(id);

    $("addslot").addEventListener("click", () => this._addSlot());
    $("copy").addEventListener("click", () => {
      this._copyOpen = !this._copyOpen;
      this._copyTargets = new Set();
      this._render();
    });
    $("allon").addEventListener("click", () => this._fillDay(true));
    $("alloff").addEventListener("click", () => this._fillDay(false));
    $("undo").addEventListener("click", () => {
      this._slots = cloneSlots(this._savedSlots);
      this._dirty = false;
      this._msg = "";
      this._render();
    });
    $("save").addEventListener("click", () => this._save());
    this._built = true;
  }

  _renderHeader(st) {
    const t = this._t;
    const $ = (id) => this.shadowRoot.getElementById(id);
    const a = st.attributes;
    $("name").textContent = this._config.title || a.friendly_name || this._config.entity;
    const unit = this._hass.config?.unit_system?.temperature || "°C";
    const num = (v) => (v === undefined || v === null ? "–" : Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 }));
    const contact = a.comfort_temperature === undefined;
    let badge = "";
    if (a.schedule_state) {
      const on = a.schedule_state === "comfort" || a.schedule_state === "in_slot";
      const lbl = contact ? (on ? t.inSlot : t.outSlot) : on ? t.comfort : t.eco;
      badge = `<span class="badge ${on ? "on" : "off"}">${lbl}</span>`;
    }
    const cur = a.current_temperature !== undefined && a.current_temperature !== null
      ? `<span class="cur">${num(a.current_temperature)} ${unit}</span>` : "";
    const tgt = a.temperature !== undefined && a.temperature !== null
      ? `<span class="tgt"><ha-icon icon="mdi:target"></ha-icon>${num(a.temperature)}</span>` : "";
    const mode = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state;
    let season = "";
    if (a.season) {
      const summer = a.season === "summer";
      season = `<span class="season ${summer ? "summer" : "winter"}" title="${t.seasonTip}">
        <ha-icon icon="${summer ? "mdi:white-balance-sunny" : "mdi:snowflake"}"></ha-icon>${summer ? t.summer : t.winter}</span>`;
    }
    this.toggleAttribute("summer", a.season === "summer");
    $("info").innerHTML = `${cur}${tgt}${badge}${season}<span class="mode">${mode}</span>`;

    const warn = $("warn");
    const hasSlots = this._savedSlots.length > 0;
    if (a.blocked) {
      warn.hidden = false;
      warn.innerHTML = `<ha-icon icon="mdi:calendar-lock"></ha-icon><span>${t.blocked}</span>`;
    } else if (st.state !== "auto" && hasSlots && (a.hvac_modes || []).includes("auto")) {
      warn.hidden = false;
      warn.innerHTML = `<ha-icon icon="mdi:information-outline"></ha-icon><span>${t.notAuto}</span><button class="btn small">${t.toAuto}</button>`;
      warn.querySelector("button").onclick = () =>
        this._hass.callService("climate", "set_hvac_mode", { entity_id: this._config.entity, hvac_mode: "auto" });
    } else {
      warn.hidden = true;
    }

    const legend = $("legend");
    const c = contact ? t.inSlot : `${t.comfort} ${num(a.comfort_temperature)} ${unit}`;
    const e = contact ? t.outSlot : `${t.eco} ${num(a.eco_temperature)} ${unit}`;
    legend.innerHTML = `<span><i class="sw on"></i>${c}</span><span><i class="sw off"></i>${e}</span>`;
  }

  _renderTabs() {
    const t = this._t;
    const tabs = this.shadowRoot.getElementById("tabs");
    const today = (new Date().getDay() + 6) % 7;
    tabs.innerHTML = DAYS.map((d, i) => {
      const changed = this._daySlotsChanged(i);
      return `<button class="tab ${i === this._day ? "sel" : ""} ${i === today ? "today" : ""}" data-d="${i}">${t.days[d]}${changed ? '<i class="dot"></i>' : ""}</button>`;
    }).join("");
    tabs.querySelectorAll(".tab").forEach((b) =>
      b.addEventListener("click", () => {
        this._day = Number(b.dataset.d);
        this._copyOpen = false;
        this._render();
      })
    );
    this.shadowRoot.getElementById("dayname").textContent = t.daysLong[DAYS[this._day]];
  }

  _daySlotsChanged(wd) {
    const now = slotsSignature(this._slots.filter((s) => s.days.has(wd)));
    const saved = slotsSignature(this._savedSlots.filter((s) => s.days.has(wd)));
    return now !== saved;
  }

  _renderSlotList() {
    const t = this._t;
    const list = this.shadowRoot.getElementById("slotlist");
    const rows = this._daySlots();
    // se non è cambiato niente per questo giorno non si ricostruisce il DOM:
    // altrimenti ogni aggiornamento di stato (es. la temperatura attuale) chiuderebbe
    // il selettore ora nativo appena aperto
    const sig = JSON.stringify([this._day, rows.map((s) => [s.id, s.start, s.end, [...s.days]])]);
    if (list.dataset.sig === sig) return;
    list.dataset.sig = sig;
    if (!rows.length) {
      list.innerHTML = `<div class="empty">${t.noSlots}</div>`;
      return;
    }
    list.innerHTML = rows.map((s) => {
      const wholeDay = s.start === s.end;
      const overnight = !wholeDay && s.end < s.start;
      const others = [...s.days].filter((d) => d !== this._day).sort((a, b) => a - b);
      const alsoLabel = others.length ? `${t.also}${others.map((d) => t.days[DAYS[d]]).join(", ")}` : "";
      const flag = wholeDay
        ? `<span class="flag" title="${t.wholeDay}"><ha-icon icon="mdi:calendar-today"></ha-icon></span>`
        : overnight
          ? `<span class="flag" title="${t.overnight}"><ha-icon icon="mdi:weather-night"></ha-icon></span>`
          : "";
      return `<div class="slot-row" data-id="${s.id}">
        <input type="time" class="t-start" value="${s.start}">
        <span class="dash">–</span>
        <input type="time" class="t-end" value="${s.end}">
        ${flag}
        ${alsoLabel ? `<span class="also">${alsoLabel}</span>` : ""}
        <button class="icon-btn del" title="${t.addSlot}"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>
      </div>`;
    }).join("");
    list.querySelectorAll(".slot-row").forEach((row) => {
      const id = row.dataset.id;
      row.querySelector(".t-start").addEventListener("change", (e) => this._updateSlotTime(id, "start", e.target.value));
      row.querySelector(".t-end").addEventListener("change", (e) => this._updateSlotTime(id, "end", e.target.value));
      row.querySelector(".del").addEventListener("click", () => this._deleteSlot(id));
    });
  }

  _renderWeek() {
    const t = this._t;
    const week = this.shadowRoot.getElementById("week");
    if (!this._config.show_week) { week.hidden = true; return; }
    week.hidden = false;
    const now = new Date();
    const today = (now.getDay() + 6) % 7;
    const pct = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
    week.innerHTML = `<div class="wtitle">${t.week}</div>` + DAYS.map((d, wd) => {
      const segs = this._daySegments(wd).map(([a, b]) =>
        `<i style="left:${(a / 1440) * 100}%;width:${((b - a) / 1440) * 100}%" title="${fmt(a)}–${fmt(b % 1440)}"></i>`
      );
      const mark = wd === today ? `<b style="left:${pct}%"></b>` : "";
      return `<div class="wrow ${wd === this._day ? "sel" : ""}" data-d="${wd}"><span>${t.days[d]}</span><div class="bar">${segs.join("")}${mark}</div></div>`;
    }).join("");
    week.querySelectorAll(".wrow").forEach((r) =>
      r.addEventListener("click", () => {
        this._day = Number(r.dataset.d);
        this._render();
      })
    );
  }

  _renderFooter() {
    const t = this._t;
    const $ = (id) => this.shadowRoot.getElementById(id);
    $("addslot").querySelector("span").textContent = t.addSlot;
    $("copy").querySelector("span").textContent = t.copy;
    $("allon").querySelector("span").textContent = t.allOn;
    $("alloff").querySelector("span").textContent = t.allOff;
    $("copy").classList.toggle("active", this._copyOpen);
    $("undo").textContent = t.undo;
    $("save").textContent = this._saving ? "…" : t.save;
    $("undo").disabled = !this._dirty || this._saving;
    $("save").disabled = !this._dirty || this._saving;
    $("msg").textContent = this._dirty ? t.unsaved : this._msg;
    $("msg").className = `msg ${this._dirty ? "dirty" : ""} ${this._msgErr ? "bad" : ""}`;

    const panel = $("copypanel");
    panel.hidden = !this._copyOpen;
    if (this._copyOpen) {
      const chips = DAYS.map((d, i) =>
        i === this._day ? "" :
        `<button class="chip ${this._copyTargets.has(i) ? "sel" : ""}" data-d="${i}">${t.days[d]}</button>`
      ).join("");
      panel.innerHTML = `<span class="ct">${t.copyTo.replace("{day}", t.days[DAYS[this._day]])}</span>
        <div class="chips">${chips}
          <button class="chip alt" data-set="wd">${t.weekdays}</button>
          <button class="chip alt" data-set="all">${t.all}</button></div>
        <button class="btn primary small" id="applycopy">${t.apply}</button>`;
      panel.querySelectorAll(".chip[data-d]").forEach((c) =>
        c.addEventListener("click", () => {
          const i = Number(c.dataset.d);
          this._copyTargets.has(i) ? this._copyTargets.delete(i) : this._copyTargets.add(i);
          this._render();
        })
      );
      panel.querySelectorAll(".chip[data-set]").forEach((c) =>
        c.addEventListener("click", () => {
          const set = c.dataset.set === "wd" ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6];
          this._copyTargets = new Set(set.filter((i) => i !== this._day));
          this._render();
        })
      );
      panel.querySelector("#applycopy").addEventListener("click", () => {
        const sourceSlots = this._slots.filter((s) => s.days.has(this._day));
        this._copyTargets.forEach((target) => {
          this._slots.forEach((s) => s.days.delete(target));
          sourceSlots.forEach((s) => s.days.add(target));
        });
        this._slots = this._slots.filter((s) => s.days.size > 0);
        this._copyOpen = false;
        this._afterEdit();
      });
    }
  }

  /* ---------- modifiche ---------- */
  _addSlot() {
    const existing = this._daySlots();
    let start = "08:00", end = "09:00";
    const last = existing[existing.length - 1];
    if (last && last.start !== last.end && toMin(last.end) < 1380) {
      start = last.end;
      end = fmt(toMin(last.end) + 60);
    }
    this._slots.push({ id: uid(), days: new Set([this._day]), start, end });
    this._afterEdit();
  }

  _updateSlotTime(id, field, value) {
    if (!value) return;
    const slot = this._slots.find((s) => s.id === id);
    if (!slot) return;
    if (slot.days.size > 1) {
      // non tocca gli altri giorni che condividono questa fascia: la separa
      slot.days.delete(this._day);
      const copy = { id: uid(), days: new Set([this._day]), start: slot.start, end: slot.end };
      copy[field] = value;
      this._slots.push(copy);
    } else {
      slot[field] = value;
    }
    this._afterEdit();
  }

  _deleteSlot(id) {
    const slot = this._slots.find((s) => s.id === id);
    if (!slot) return;
    slot.days.delete(this._day);
    if (slot.days.size === 0) this._slots = this._slots.filter((s) => s !== slot);
    this._afterEdit();
  }

  _fillDay(value) {
    this._slots.forEach((s) => s.days.delete(this._day));
    this._slots = this._slots.filter((s) => s.days.size > 0);
    if (value) this._slots.push({ id: uid(), days: new Set([this._day]), start: "00:00", end: "00:00" });
    this._afterEdit();
  }

  _afterEdit() {
    this._dirty = slotsSignature(this._slots) !== this._savedSig;
    this._msg = "";
    this._msgErr = false;
    this._render();
  }

  async _save() {
    const t = this._t;
    this._saving = true;
    this._render();
    try {
      await this._hass.callService("climate_manager", "set_schedule", {
        slots: denormalizeSlots(this._slots),
      }, { entity_id: this._config.entity });
      this._savedSlots = cloneSlots(this._slots);
      this._savedSig = slotsSignature(this._slots);
      this._dirty = false;
      this._sig = null; // ricarica dallo stato appena arriva l'aggiornamento
      this._msg = t.saved;
      this._msgErr = false;
    } catch (e) {
      this._msg = `${t.error}: ${e.message || e}`;
      this._msgErr = true;
    }
    this._saving = false;
    this._render();
  }
}

const STYLE = `
  :host { --cm-on: var(--state-climate-heat-color, #ff8a00); --cm-off: var(--state-climate-cool-color, #2b9af3); }
  :host([summer]) { --cm-on: var(--state-climate-cool-color, #2b9af3); --cm-off: #8a8a8a; }
  .season { font: inherit; display:inline-flex; align-items:center; gap:4px; padding:2px 10px; border-radius:10px;
            border:1px solid var(--divider-color); background:none; color: var(--primary-text-color); }
  .season ha-icon { --mdc-icon-size:16px; }
  .season.winter ha-icon { color: #4fc3f7; } .season.summer ha-icon { color: #ffb300; }
  [hidden] { display: none !important; }
  ha-card { padding: 16px; }
  .err { color: var(--error-color); }
  .head { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
  .title { display:flex; align-items:center; gap:8px; font-size:1.15em; font-weight:500; }
  .title ha-icon { color: var(--cm-on); }
  .info { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:.9em; color: var(--secondary-text-color); }
  .info .cur { font-size:1.25em; color: var(--primary-text-color); font-weight:500; }
  .info .tgt { display:inline-flex; align-items:center; gap:2px; }
  .info .tgt ha-icon { --mdc-icon-size:16px; }
  .badge { padding:2px 8px; border-radius:10px; font-weight:500; color:#fff; }
  .badge.on { background: var(--cm-on); } .badge.off { background: var(--cm-off); }
  .mode { text-transform: capitalize; }
  .warn { margin-top:10px; display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:8px;
          background: rgba(var(--rgb-warning-color, 255,166,0), .15); font-size:.88em; flex-wrap:wrap; }
  .warn span { flex:1; min-width:150px; }
  .tabs { display:grid; grid-template-columns: repeat(7,1fr); gap:4px; margin-top:14px; }
  .tab { position:relative; border:1px solid var(--divider-color); background:none; color: var(--primary-text-color);
         border-radius:8px; padding:6px 0; cursor:pointer; font: inherit; font-size:.9em; }
  .tab.today { font-weight:700; }
  .tab.sel { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .tab .dot { position:absolute; top:3px; right:4px; width:6px; height:6px; border-radius:50%; background: var(--warning-color, orange); }
  .dayname { margin:10px 0 6px; font-size:.85em; color: var(--secondary-text-color); }
  .slotlist { display:flex; flex-direction:column; gap:8px; }
  .empty { color: var(--secondary-text-color); font-size:.88em; padding:10px 2px; }
  .slot-row { display:flex; align-items:center; gap:8px; background: var(--secondary-background-color, rgba(127,127,127,.08));
              border-radius:10px; padding:8px 10px; flex-wrap:wrap; }
  .slot-row input[type=time] { font: inherit; font-variant-numeric: tabular-nums; background: var(--card-background-color, #222);
              color: var(--primary-text-color); border:1px solid var(--divider-color); border-radius:6px; padding:4px 6px; }
  .slot-row .dash { color: var(--secondary-text-color); }
  .slot-row .flag ha-icon { --mdc-icon-size:16px; color: var(--secondary-text-color); display:flex; }
  .slot-row .also { font-size:.78em; color: var(--secondary-text-color); }
  .slot-row .del { margin-left:auto; background:none; border:none; color: var(--secondary-text-color); cursor:pointer;
              display:flex; align-items:center; padding:4px; border-radius:50%; }
  .slot-row .del:hover { color: var(--error-color); background: rgba(var(--rgb-error-color,219,68,55),.1); }
  .addslot { margin-top:2px; align-self:flex-start; }
  .legend { display:flex; gap:14px; flex-wrap:wrap; font-size:.85em; margin-top:10px; align-items:center; }
  .legend span { display:inline-flex; align-items:center; gap:6px; }
  .sw { width:12px; height:12px; border-radius:3px; display:inline-block; } .sw.on { background: var(--cm-on); } .sw.off { background: var(--cm-off); opacity:.7; }
  .tools { display:flex; gap:6px; margin-top:12px; flex-wrap:wrap; }
  .btn { font: inherit; font-size:.88em; border-radius:8px; padding:6px 12px; cursor:pointer; border:1px solid var(--divider-color);
         background:none; color: var(--primary-text-color); display:inline-flex; align-items:center; gap:6px; }
  .btn ha-icon { --mdc-icon-size:18px; }
  .btn.small { padding:4px 10px; }
  .btn.active { border-color: var(--primary-color); color: var(--primary-color); }
  .btn.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .btn:disabled { opacity:.4; cursor:default; }
  .copypanel { margin-top:8px; padding:10px; border-radius:8px; border:1px dashed var(--divider-color); display:flex; flex-direction:column; gap:8px; }
  .copypanel .ct { font-size:.88em; }
  .chips { display:flex; gap:6px; flex-wrap:wrap; }
  .chip { font: inherit; font-size:.85em; padding:4px 10px; border-radius:14px; border:1px solid var(--divider-color); background:none; color: var(--primary-text-color); cursor:pointer; }
  .chip.sel { background: var(--primary-color); color: var(--text-primary-color,#fff); border-color: var(--primary-color); }
  .chip.alt { border-style:dashed; }
  .copypanel .btn { align-self:flex-end; }
  .week { margin-top:14px; display:flex; flex-direction:column; gap:4px; }
  .wtitle { font-size:.85em; color: var(--secondary-text-color); margin-bottom:2px; }
  .wrow { display:flex; align-items:center; gap:8px; cursor:pointer; border-radius:4px; padding:1px 2px; }
  .wrow.sel { background: rgba(var(--rgb-primary-color, 3,169,244), .12); }
  .wrow span { width:32px; font-size:.8em; color: var(--secondary-text-color); }
  .wrow .bar { position:relative; flex:1; height:10px; border-radius:5px; background: rgba(var(--rgb-primary-text-color, 127,127,127), .08); overflow:hidden; }
  .wrow .bar i { position:absolute; top:0; bottom:0; background: var(--cm-on); }
  .wrow .bar b { position:absolute; top:0; bottom:0; width:2px; background: var(--error-color, red); }
  .foot { display:flex; align-items:center; gap:8px; margin-top:14px; }
  .msg { flex:1; font-size:.85em; color: var(--secondary-text-color); }
  .msg.dirty { color: var(--warning-color, orange); } .msg.bad { color: var(--error-color); }
`;

if (!customElements.get("climate-manager-schedule-card")) {
  customElements.define("climate-manager-schedule-card", ClimateManagerScheduleCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "climate-manager-schedule-card",
    name: "Climate Manager – Cronotermostato",
    description: "Programma settimanale con elenco fasce orarie per i termostati Climate Manager",
    preview: true,
    documentationURL: "https://github.com/ichnusa82/climate_manager",
  });
  console.info(`%c CLIMATE-MANAGER-SCHEDULE-CARD %c ${CM_VERSION} `, "background:#ff8a00;color:#fff", "background:#333;color:#fff");
}

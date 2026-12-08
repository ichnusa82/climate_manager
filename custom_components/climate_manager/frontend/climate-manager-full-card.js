// Climate Manager – card unica (Termostato + Programma) con tab in alto.
// Non duplica la logica: incapsula al suo interno un'istanza di
// <climate-manager-card> e una di <climate-manager-schedule-card>,
// mostrandone una per volta in base al tab selezionato.
const CM_FULL_VERSION = "1.1.1";

const I18N = {
  it: {
    thermostat: "Termostato",
    schedule: "Programma",
    editor: {
      entity: "Entità termostato",
      name: "Nome (opzionale)",
      show_modes: "Mostra modalità",
      show_presets: "Mostra preset",
      lock_enabled: "Pulsante lucchetto (blocca regolazione e impostazioni)",
      show_week: "Mostra riepilogo settimana nel programma",
      entities: "Entità di stato (caldaia, pompa, finestra...)",
      show_schedule_tab: "Includi il tab \"Programma\" in questa card (disattiva se usi una card Cronotermostato separata)",
    },
  },
  en: {
    thermostat: "Thermostat",
    schedule: "Schedule",
    editor: {
      entity: "Thermostat entity",
      name: "Name (optional)",
      show_modes: "Show modes",
      show_presets: "Show presets",
      lock_enabled: "Padlock button (locks controls and settings)",
      show_week: "Show week summary in the schedule",
      entities: "Status entities (boiler, pump, window...)",
      show_schedule_tab: "Include the \"Schedule\" tab in this card (turn off if you use a separate Schedule card)",
    },
  },
};

const STYLE = `
  :host { display:block; }
  ha-card { position:relative; padding: 10px 10px 0; overflow:hidden;
    --muted: var(--secondary-text-color, #8a8f98);
    --surface: var(--secondary-background-color, rgba(127,127,127,.08));
  }
  .tabs { position:relative; display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:4px;
    background: var(--surface); border-radius:14px; padding:3px; margin-bottom:2px; }
  .tab-btn { font: inherit; border:none; background:none; cursor:pointer; color:var(--muted);
    padding:9px 6px; border-radius:11px; font-size:.86rem; font-weight:600;
    -webkit-tap-highlight-color: transparent; }
  .tab-btn.active { background: var(--card-background-color, #fff); color: var(--primary-color, #ff7a2f);
    box-shadow: 0 1px 2px rgba(0,0,0,.18); }
  .pane[hidden] { display:none; }
  climate-manager-card, climate-manager-schedule-card { display:block; }
`;

function lang(hass) {
  var _a;
  return (((_a = hass === null || hass === void 0 ? void 0 : hass.locale) === null || _a === void 0 ? void 0 : _a.language) || (hass === null || hass === void 0 ? void 0 : hass.language) || "it").slice(0, 2);
}

class ClimateManagerFullCard extends HTMLElement {
  constructor() {
    super();
    this._tab = "thermo";
    this._built = false;
  }
  static getConfigElement() {
    return document.createElement("climate-manager-full-card-editor");
  }
  static getStubConfig(hass) {
    const ent = Object.keys((hass === null || hass === void 0 ? void 0 : hass.states) || {}).find((e) => e.startsWith("climate."));
    return { entity: ent || "climate.esempio" };
  }
  _tabKey() {
    return `climate-manager-full-card-tab:${this._config.entity}`;
  }
  _loadTab() {
    try {
      return localStorage.getItem(this._tabKey()) === "sched" ? "sched" : "thermo";
    }
    catch (e) {
      return "thermo";
    }
  }
  setConfig(config) {
    if (!config || !config.entity || !String(config.entity).startsWith("climate.")) {
      throw new Error("Specifica un'entità climate (es. entity: climate.salone)");
    }
    this._config = config;
    this._tab = this._loadTab();
    if (this._built) {
      this._applyConfigToChildren();
      this._renderTabs();
    }
    if (this._hass) this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    if (this._thermoEl) this._thermoEl.hass = hass;
    if (this._schedEl) this._schedEl.hass = hass;
  }
  getCardSize() {
    return 9;
  }
  _t() {
    return I18N[lang(this._hass)] || I18N.en;
  }
  _applyConfigToChildren() {
    const cfg = this._config;
    this._thermoEl.setConfig({
      entity: cfg.entity,
      name: cfg.name,
      show_modes: cfg.show_modes !== false,
      show_presets: cfg.show_presets !== false,
      lock_enabled: !!cfg.lock_enabled,
      entities: cfg.entities,
      selects: cfg.selects,
    });
    if (this._schedEl) {
      this._schedEl.setConfig({
        entity: cfg.entity,
        title: cfg.name,
        show_week: cfg.show_week !== false,
      });
    }
  }
  _flatten(el) {
    // annulla lo sfondo/ombra della ha-card interna: la card unica ha già il proprio contenitore
    el.style.setProperty("--ha-card-box-shadow", "none");
    el.style.setProperty("--ha-card-background", "transparent");
    el.style.setProperty("--ha-card-border-width", "0");
    el.style.margin = "0";
  }
  _build() {
    const showSched = this._config.show_schedule_tab !== false;
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        <div class="tabs" id="tabs">
          <button class="tab-btn" data-tab="thermo" id="tab-thermo"></button>
          <button class="tab-btn" data-tab="sched" id="tab-sched"></button>
        </div>
        <div class="pane" id="pane-thermo"></div>
        <div class="pane" id="pane-sched" hidden></div>
      </ha-card>`;
    this._thermoEl = document.createElement("climate-manager-card");
    this._flatten(this._thermoEl);
    this.shadowRoot.getElementById("pane-thermo").appendChild(this._thermoEl);
    if (showSched) {
      this._schedEl = document.createElement("climate-manager-schedule-card");
      this._flatten(this._schedEl);
      this.shadowRoot.getElementById("pane-sched").appendChild(this._schedEl);
    }
    this._applyConfigToChildren();
    this.shadowRoot.getElementById("tab-thermo").addEventListener("click", () => this._setTab("thermo"));
    this.shadowRoot.getElementById("tab-sched").addEventListener("click", () => this._setTab("sched"));
    this._built = true;
    this._renderTabs();
  }
  _setTab(tab) {
    this._tab = tab;
    try {
      localStorage.setItem(this._tabKey(), tab);
    }
    catch (e) { }
    this._renderTabs();
  }
  _renderTabs() {
    if (!this._built) return;
    const t = this._t();
    const tabs = this.shadowRoot.getElementById("tabs");
    const bt = this.shadowRoot.getElementById("tab-thermo");
    const bs = this.shadowRoot.getElementById("tab-sched");
    const pt = this.shadowRoot.getElementById("pane-thermo");
    const ps = this.shadowRoot.getElementById("pane-sched");
    const hasSched = !!this._schedEl;
    if (!hasSched) {
      tabs.hidden = true;
      pt.hidden = false;
      ps.hidden = true;
      return;
    }
    tabs.hidden = false;
    const sched = this._tab === "sched";
    bt.textContent = t.thermostat;
    bs.textContent = t.schedule;
    bt.classList.toggle("active", !sched);
    bs.classList.toggle("active", sched);
    pt.hidden = sched;
    ps.hidden = !sched;
  }
  _render() {
    if (!this._built) return;
    this._renderTabs();
  }
}

class ClimateManagerFullCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign({ show_modes: true, show_presets: true, lock_enabled: false, show_week: true, show_schedule_tab: true }, config);
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }
  _render() {
    if (!this._hass || !this._config) return;
    const L = (I18N[lang(this._hass)] || I18N.en).editor;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => L[s.name] || s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = Object.assign({}, ev.detail.value);
        if (Array.isArray(cfg.entities) && !cfg.entities.length) delete cfg.entities;
        if (!cfg.name) delete cfg.name;
        this._config = cfg;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "entity", required: true, selector: { entity: { domain: "climate" } } },
      { name: "name", selector: { text: {} } },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "show_modes", selector: { boolean: {} } },
          { name: "show_presets", selector: { boolean: {} } },
          { name: "lock_enabled", selector: { boolean: {} } },
          { name: "show_schedule_tab", selector: { boolean: {} } },
          { name: "show_week", selector: { boolean: {} } },
        ],
      },
      { name: "entities", selector: { entity: { multiple: true } } },
    ];
    // l'editor visuale gestisce solo liste di stringhe
    const data = Object.assign({}, this._config);
    if (Array.isArray(data.entities)) data.entities = data.entities.map((e) => (typeof e === "string" ? e : e.entity));
    this._form.data = data;
  }
}

customElements.define("climate-manager-full-card", ClimateManagerFullCard);
customElements.define("climate-manager-full-card-editor", ClimateManagerFullCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "climate-manager-full-card",
  name: "Climate Manager – Termostato + Programma",
  description: "Un'unica card con tab per passare tra regolazione del termostato e programmazione settimanale",
  preview: true,
  documentationURL: "https://github.com/ichnusa82/climate_manager",
});

console.info(`%c CLIMATE-MANAGER-FULL-CARD %c v${CM_FULL_VERSION} `, "color:#fff;background:#ff7a2f;font-weight:700", "color:#ff7a2f;background:#222");

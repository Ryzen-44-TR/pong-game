import { formatNumber, formatOne, setText } from "./core/utils.js";
import {
  STATIONS, STATION_KEYS, META, META_KEYS, POWERS,
  stationCost, metaCost, computeMods,
} from "./game/content.js";

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {};
    const ids = [
      "stage", "hud", "loading", "loadingBar", "loadingText", "title", "startBtn",
      "startBtnLabel", "resumeNote", "howtoBtn", "workshopBtnTitle", "howto",
      "closeHowto", "howtoStart", "workshop", "closeWorkshop", "workshopStars",
      "metaList", "powerOverlay", "powerCards", "powerSub", "rewardOverlay",
      "rewardKicker", "rewardTitle", "rewardMessage", "rewardGold", "rewardStars",
      "rewardLight", "rewardContinue", "pauseOverlay", "pauseLevel", "pauseCoins",
      "pauseStars", "resumeBtn", "pauseWorkshopBtn", "qualityBtn", "pauseSoundBtn",
      "resetBtn", "coinPill", "starPill", "coinValue", "starValue",
      "levelTitle", "levelBar", "levelCount", "camBtn", "soundBtn", "menuBtn",
      "weatherChip", "weatherLabel", "stormMeter", "stormPct", "stormBar", "stormTime",
      "floaters", "hint", "banner", "bannerKicker", "bannerTitle", "bannerSub",
      "sheet", "sheetToggle", "toasts", "cameraToast", "flash", "upgradeCards",
    ];
    for (const id of ids) this.el[id] = $(id);
    this.stationEls = {};
    for (const key of STATION_KEYS) {
      this.stationEls[key] = {
        sub: $('' + key + 'Sub'),
        cost: $('' + key + 'Cost'),
        btn: $('' + key + 'Btn'),
      };
    }
    this.weatherIconUse = this.el.weatherChip.querySelector("use");
    this.hintTimer = 0;
    this.lastCoinsShown = -1;
    this.lastStarsShown = -1;
    this._cameraToastTimer = 0;
  }

  /* ---------------- yükleme ---------------- */
  loadingProgress(progress, text) {
    const pct = Math.round(progress * 100);
    this.el.loadingBar.style.width = pct + "%";
    if (text) setText(this.el.loadingText, text);
  }

  hideLoading() {
    this.el.loading.classList.add("done");
    setTimeout(() => this.el.loading.classList.add("hidden"), 700);
  }

  /* ---------------- başlık ---------------- */
  showTitle(state, info) {
    this.el.title.classList.remove("hidden", "done");
    const lbl = state.level > 1 ? "DEVAM ET" : "OYNA";
    setText(this.el.startBtnLabel, lbl);
    const suffix = state.level > 1
      ? `Kaldığın yer: Bölüm ${state.level} · ${info.name}`
      : "Bölüm 1 · yeni bir yolculuk";
    setText(this.el.resumeNote, suffix);
  }

  hideTitle() {
    this.el.title.classList.add("done");
    setTimeout(() => this.el.title.classList.add("hidden"), 520);
  }

  showHUD() {
    this.el.hud.classList.remove("hidden");
    this.el.sheet.classList.remove("hidden");
  }

  hideHUD() {
    this.el.hud.classList.add("hidden");
    this.el.sheet.classList.add("hidden");
  }

  /* ---------------- HUD ---------------- */
  setCoins(coins) {
    const v = Math.floor(coins);
    if (v === this.lastCoinsShown) return;
    this.lastCoinsShown = v;
    setText(this.el.coinValue, formatNumber(v));
  }

  setStars(stars) {
    const v = Math.floor(stars);
    if (v === this.lastStarsShown) return;
    this.lastStarsShown = v;
    setText(this.el.starValue, formatNumber(v));
  }

  setLevel(info) {
    setText(this.el.levelTitle, info.title);
    this.setProgress(0, info.required);
    this.setStormMode(info.isStorm);
    if (info.isStorm) {
      setText(this.el.levelCount, "25 sn");
    }
  }

  setProgress(delivered, required) {
    if (!required) {
      this.el.levelBar.style.width = "0%";
      return;
    }
    const ratio = Math.min(1, delivered / required);
    this.el.levelBar.style.width = (ratio * 100).toFixed(1) + "%";
    setText(this.el.levelCount, `${Math.min(delivered, required)}/${required}`);
  }

  setStormProgress(elapsed, remaining, continuity) {
    this.el.levelBar.style.width = (Math.min(1, elapsed) * 100).toFixed(1) + "%";
    setText(this.el.levelCount, `${Math.ceil(remaining)} sn`);
    setText(this.el.stormPct, `%${Math.round(elapsed * 100)}`);
    this.el.stormBar.style.width = (Math.min(1, elapsed) * 100).toFixed(1) + "%";
    setText(this.el.stormTime, `${Math.ceil(remaining)} sn · ışık %${Math.round(continuity * 100)}`);
  }

  setWeather(theme) {
    setText(this.el.weatherLabel, theme.name);
    this.weatherIconUse.setAttribute("href", `#i-${theme.icon || "cloud"}`);
    this.el.weatherChip.classList.toggle("storm", theme.id === "storm");
  }

  setStormMode(active) {
    this.el.stormMeter.classList.toggle("hidden", !active);
    this.el.weatherChip.classList.toggle("hidden", active);
    if (active) {
      this.el.stormMeter.classList.remove("hidden");
      this.el.weatherChip.classList.add("hidden");
      setText(this.el.stormPct, "%0");
      this.el.stormBar.style.width = "0%";
      setText(this.el.stormTime, "25 sn · ışık %0");
    } else {
      this.el.weatherChip.classList.remove("hidden");
    }
  }

  setCameraMode(mode, withToast = false) {
    const label = mode === "close" ? "Yakın Ada" : "Geniş Gökyüzü";
    this.el.camBtn.title = label + " · dokun ve değiştir";
    this.el.camBtn.setAttribute("aria-label", `Kamera: ${label}. Değiştirmek için dokun.`);
    if (withToast) this.cameraToast(label);
  }

  cameraToast(text) {
    this.el.cameraToast.textContent = text;
    this.el.cameraToast.classList.add("show");
    clearTimeout(this._cameraToastTimer);
    this._cameraToastTimer = setTimeout(() => this.el.cameraToast.classList.remove("show"), 1500);
  }

  setMuted(muted) {
    const use = this.el.soundBtn.querySelector("use");
    use.setAttribute("href", muted ? "#i-muted" : "#i-sound");
    this.el.soundBtn.setAttribute("aria-label", muted ? "Sesi aç" : "Sesi kapat");
    const pauseUse = this.el.pauseSoundBtn.querySelector("use");
    if (pauseUse) pauseUse.setAttribute("href", muted ? "#i-muted" : "#i-sound");
  }

  setQualityLabel(q) {
    setText(this.el.qualityBtn, `Grafik: ${q === "high" ? "Yüksek" : "Dengeli"}`);
  }

  setHint(visible) {
    this.el.hint.classList.toggle("hidden", !visible);
    if (visible) {
      clearTimeout(this.hintTimer);
      this.hintTimer = setTimeout(() => this.el.hint.classList.add("hidden"), 7000);
    }
  }

  hideHint() {
    this.el.hint.classList.add("hidden");
    clearTimeout(this.hintTimer);
  }

  /* ---------------- alt panel ---------------- */
  setSheetCollapsed(collapsed) {
    this.el.sheet.classList.toggle("collapsed", collapsed);
    this.el.sheetToggle.setAttribute("aria-expanded", String(!collapsed));
  }

  updateUpgrades(state) {
    const mods = computeMods(state);
    for (const key of STATION_KEYS) {
      const station = STATIONS[key];
      const level = state.stations[key];
      const maxed = level >= station.max;
      const cost = stationCost(key, level);
      const els = this.stationEls[key];
      if (!els.sub) continue;
      let sub = "";
      if (key === "wind") {
        const rate = mods.passive;
        sub = level > 0 ? `Sv ${level} · +${formatOne(rate)}/sn` : "Sv 0 · pasif";
      } else if (key === "mirror") {
        sub = mods.mirrorRate > 0
          ? `Sv ${level} · yan ışın %${Math.round(mods.mirrorRate * 100)}`
          : "Sv 0 · kapalı";
      } else {
        sub = `Sv ${level} · güç +%${level * 10}`;
      }
      setText(els.sub, sub);
      if (els.cost) setText(els.cost, maxed ? "—" : formatNumber(cost));
      if (els.cost && els.cost.parentElement) {
        els.cost.parentElement.style.visibility = maxed ? "hidden" : "visible";
      }
      const btn = els.btn;
      if (!btn) continue;
      setText(btn, maxed ? "TAM" : "YÜKSELT");
      btn.classList.toggle("max", maxed);
      btn.classList.toggle("poor", !maxed && state.coins < cost);
      btn.disabled = maxed;
      btn.setAttribute("data-station", key);
    }
    this.setCoins(state.coins);
    this.setStars(state.stars);
  }

  /* ---------------- yıldız atölyesi ---------------- */
  renderMeta(state) {
    setText(this.el.workshopStars, formatNumber(state.stars));
    let html = "";
    for (const key of META_KEYS) {
      const meta = META[key];
      const level = state.meta[key];
      const maxed = level >= meta.max;
      const cost = metaCost(key, level);
      const pips = Array.from({ length: meta.max }, (_, i) =>
        `<i class="${i < level ? "on" : ""}"></i>`).join("");
      const poor = !maxed && state.stars < cost;
      html += `
        <div class="meta-row">
          <div class="meta-icon"><svg class="icon"><use href="#i-${meta.icon}"/></svg></div>
          <div class="meta-text">
            <h3>${meta.name} <span class="meta-lv">Sv ${level}/${meta.max}</span></h3>
            <p>${level > 0 ? meta.effect(level) : meta.blurb}</p>
            <div class="meta-pips">${pips}</div>
          </div>
          <button class="meta-buy ${maxed ? "max" : poor ? "poor" : ""}" data-meta="${key}" ${maxed ? "disabled" : ""}>
            ${maxed ? "TAM" : `<span class="cost"><svg class="icon"><use href="#i-star"/></svg>${formatNumber(cost)}</span><span>GELİŞTİR</span>`}
          </button>
        </div>`;
    }
    this.el.metaList.innerHTML = html;
  }

  showWorkshop(state) {
    this.renderMeta(state);
    this.el.workshop.classList.remove("hidden");
  }

  hideWorkshop() {
    this.el.workshop.classList.add("hidden");
  }

  /* ---------------- güç kartları ---------------- */
  showPowerCards(ids, level, onPick) {
    setText(this.el.powerSub, `Bölüm ${level} tamamlandı. Fenerin için bir güç seç.`);
    let html = "";
    for (const id of ids) {
      const p = POWERS[id];
      html += `
        <button class="power-card" data-power="${id}">
          <span class="p-icon"><svg class="icon"><use href="#i-${p.icon}"/></svg></span>
          <span class="p-body">
            <h3>${p.name}</h3>
            <p>${p.desc}</p>
          </span>
          <span class="p-arrow" aria-hidden="true">›</span>
        </button>`;
    }
    this.el.powerCards.innerHTML = html;
    this.el.powerOverlay.classList.remove("hidden");
    const buttons = [...this.el.powerCards.querySelectorAll(".power-card")];
    let picked = false;
    for (const btn of buttons) {
      btn.addEventListener("click", () => {
        if (picked) return;
        picked = true;
        buttons.forEach((b) => { b.disabled = true; b.style.opacity = b === btn ? "1" : "0.4"; });
        setTimeout(() => onPick(btn.dataset.power), 180);
      });
    }
  }

  hidePowerCards() {
    this.el.powerOverlay.classList.add("hidden");
  }

  /* ---------------- ödül ---------------- */
  showReward({ gold, stars, continuity, delivered }) {
    setText(this.el.rewardGold, "+" + formatNumber(gold));
    setText(this.el.rewardStars, "+" + formatNumber(stars));
    setText(this.el.rewardLight, `%${Math.round(continuity * 100)}`);
    setText(this.el.rewardMessage, `Bu fırtınada ${delivered} gemiye altın taşıdın. Işığını zamanın %${Math.round(continuity * 100)}'inde gemilerin üzerinde tuttun.`);
    this.el.rewardOverlay.classList.remove("hidden");
  }

  hideReward() {
    this.el.rewardOverlay.classList.add("hidden");
  }

  /* ---------------- duraklat ---------------- */
  showPause(state, level) {
    setText(this.el.pauseLevel, level);
    setText(this.el.pauseCoins, formatNumber(state.coins));
    setText(this.el.pauseStars, formatNumber(state.stars));
    this.setQualityLabel(state.quality);
    this.setMuted(state.muted);
    this.el.pauseOverlay.classList.remove("hidden");
  }

  hidePause() {
    this.el.pauseOverlay.classList.add("hidden");
  }

  showHowto() {
    this.el.howto.classList.remove("hidden");
  }

  hideHowto() {
    this.el.howto.classList.add("hidden");
  }

  /* ---------------- uçan etiketler / bildirim ---------------- */
  floater(text, screen, kind = "gold") {
    const div = document.createElement("div");
    div.className = "floater" + (kind === "star" ? " star" : "");
    div.innerHTML = `<svg class="icon"><use href="#i-${kind === "star" ? "star" : "coin"}"/></svg><span>${text}</span>`;
    div.style.left = `${screen.x + (Math.random() - 0.5) * 16}px`;
    div.style.top = `${screen.y + (Math.random() - 0.5) * 10}px`;
    this.el.floaters.appendChild(div);
    setTimeout(() => div.remove(), 2000);
  }

  toast(text, kind = "") {
    const div = document.createElement("div");
    div.className = "toast" + (kind ? " " + kind : "");
    div.textContent = text;
    this.el.toasts.appendChild(div);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => div.remove(), 2800);
  }

  banner(info, themeName, newShip) {
    setText(this.el.bannerKicker, `BÖLÜM ${info.level}`);
    setText(this.el.bannerTitle, info.name.toLocaleUpperCase("tr-TR"));
    const sub = newShip ? `${themeName} · yeni gemi: ${newShip}` : `${themeName} · kervan yolu`;
    setText(this.el.bannerSub, sub);
    const b = this.el.banner;
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
  }

  setFlash(v) {
    this.el.flash.style.opacity = Math.min(0.85, v).toFixed(3);
  }

  /* ---------------- diğer ---------------- */
  setStartLabel(label) {
    setText(this.el.startBtnLabel, label);
  }

  setSheetVisible(visible) {
    this.el.sheet.classList.toggle("hidden", !visible);
  }

  updateStormChip(active) {
    this.setStormMode(active);
  }
}

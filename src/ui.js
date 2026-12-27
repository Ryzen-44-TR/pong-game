import { clamp, formatNumber, formatOne, setText } from "./core/utils.js";
import {
  STATIONS, STATION_KEYS, META, META_KEYS, POWERS, LIGHT_MODES,
  stationCost, metaCost, computeMods, levelInfo, levelGoals,
} from "./game/content.js";
import { SHIP_INFO, SHIP_ORDER } from "./world/ships.js";
import {
  LIGHTHOUSES, LANTERN_BY_ID, DEFAULT_LANTERN, LANTERN_MAX_LEVEL,
  lanternStats, lanternLevel, lanternUnlocked, equippedLantern,
  lanternUpgradeCost, collectionBonus, ultimateForElement,
} from "./game/lighthouses.js";

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {};
    const ids = [
      "stage", "hud", "loading", "loadingBar", "loadingText", "loadingStep",
      "loadingPercent", "loadingTrack", "loadingTip", "loadingRetry", "title", "startBtn",
      "startBtnLabel", "resumeNote", "howtoBtn", "workshopBtnTitle", "howto",
      "closeHowto", "howtoStart", "workshop", "closeWorkshop", "workshopStars",
      "metaList", "powerOverlay", "powerCards", "powerSub", "rewardOverlay",
      "rewardKicker", "rewardTitle", "rewardMessage", "rewardGold", "rewardStars",
      "rewardLight", "rewardContinue", "pauseOverlay", "pauseLevel", "pauseCoins",
      "pauseStars", "resumeBtn", "pauseWorkshopBtn", "pauseMenuBtn", "qualityBtn", "pauseSoundBtn",
      "resetBtn", "coinPill", "starPill", "coinValue", "starValue",
      "levelTitle", "levelBar", "levelCount", "camBtn", "soundBtn", "menuBtn",
      "weatherChip", "weatherLabel", "stormMeter", "stormPct", "stormBar", "stormTime",
      "floaters", "hint", "banner", "bannerKicker", "bannerTitle", "bannerSub",
      "sheet", "sheetToggle", "toasts", "cameraToast", "flash", "upgradeCards",
      "comboChip", "comboLabel", "comboBar", "lightChip", "lightLabel",
      "codexList", "codexCount", "requestChip", "requestName", "requestDetail", "requestBar",
      "dailyChip", "dailyDetail", "dailyBar",
      "signalBtn", "signalLabel", "signalBar", "shieldBtn", "shieldLabel", "shieldBar",
      "lensStun", "hullLine", "hullBar", "hullText",
      "repairBtn", "repairCost", "dangerVignette", "defeatOverlay", "defeatLevel",
      "defeatCoins", "defeatTower", "defeatRetry", "defeatTitleBtn",
      "screenTop", "screenHeading", "screenTitle", "screenSub", "bottomNav",
      "tycoonScreen", "lighthousesScreen", "levelsScreen", "battleLevel",
      "idleGold", "collectBtn", "lhCaption", "lhStats", "lhDesc", "lhList",
      "lhEquip", "lhUpgrade", "levelPath", "levelsPlayBtn", "levelsScroll",
      "chapterKicker", "chapterTitle", "damageLayer", "shieldFlash",
      "settingsBtn", "settingsOverlay", "closeSettings", "setSoundBtn", "setSoundLabel", "setQualityBtn", "setQualityLabel", "setResetBtn",
      "setMotionBtn", "setMotionLabel", "setHapticsBtn", "setHapticsLabel", "ultBtn", "ultBar", "ultLabel", "ultIcon",
      "stormLine", "stormLineBar", "stormLineTime", "levelResult", "resultTitle",
      "resultStars", "resultSub", "resultGoals", "resultContinue", "lhCollection", "lhUlt",
      "chapterGoals",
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
    this.lastCombo = 0;
    this._cameraToastTimer = 0;
    this._titleTimer = 0;
    this._loadingStartedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    this._loadingTimer = 0;
    this._loadingHideTimer = 0;
    this.el.loadingRetry?.addEventListener("click", () => window.location.reload());
  }

  /* ---------------- ekran kabuğu ---------------- */
  showScreen(name) {
    const screens = { menu: this.el.title, tycoon: this.el.tycoonScreen, lighthouses: this.el.lighthousesScreen, levels: this.el.levelsScreen };
    for (const [key, el] of Object.entries(screens)) {
      if (!el) continue;
      if (key === name) {
        el.classList.remove("hidden");
        if (key === "menu") el.classList.remove("done");
      } else {
        el.classList.add("hidden");
      }
    }
    this.el.screenTop?.classList.remove("hidden");
    this.el.bottomNav?.classList.remove("hidden");
    this.el.hud?.classList.add("hidden");
    this.el.signalBtn?.classList.add("hidden");
    this.el.shieldBtn?.classList.add("hidden");
    for (const btn of this.el.bottomNav?.querySelectorAll("[data-screen]") || []) {
      btn.classList.toggle("active", btn.dataset.screen === name);
    }
    const heading = this.el.screenHeading;
    if (heading) heading.classList.toggle("hidden", name === "menu");
    this.el.screenTitle?.closest(".screen-heading")?.classList.toggle("menu", name === "menu");
  }

  hideScreens() {
    for (const el of [this.el.title, this.el.tycoonScreen, this.el.lighthousesScreen, this.el.levelsScreen]) {
      el?.classList.add("hidden");
    }
    this.el.screenTop?.classList.add("hidden");
    this.el.bottomNav?.classList.add("hidden");
  }

  setScreenHeading(title, sub = "") {
    setText(this.el.screenTitle, title);
    setText(this.el.screenSub, sub);
    this.el.screenHeading?.classList.remove("hidden");
  }

  setActiveTab(name) {
    for (const btn of this.el.bottomNav?.querySelectorAll("[data-screen]") || []) {
      btn.classList.toggle("active", btn.dataset.screen === name);
    }
  }

  /* ---------------- fenerler ekranı ---------------- */
  renderLighthouses(state, selectedId = DEFAULT_LANTERN) {
    const selected = LANTERN_BY_ID[selectedId] || LANTERN_BY_ID[DEFAULT_LANTERN];
    const unlocked = lanternUnlocked(state, selected.id);
    const level = lanternLevel(state, selected.id);
    const stats = lanternStats(state, selected.id);
    const equipped = equippedLantern(state);
    setText(this.el.lhCaption, `${selected.name} · Sv ${level}/${LANTERN_MAX_LEVEL}`);
    setText(this.el.lhDesc, selected.desc);
    const collection = collectionBonus(state);
    if (this.el.lhCollection) {
      const active = collection.active.map((t) => t.label).join(" · ");
      const next = collection.next
        ? ` · ${collection.next.need} fenerde ${collection.next.label}`
        : " · TAM KOLEKSİYON";
      this.el.lhCollection.innerHTML = `<b>KOLEKSİYON ${Math.min(10, collection.count)}/10</b><span>${active || "Henüz bonus yok"}${next}</span>`;
    }
    const ult = ultimateForElement(selected.element);
    if (this.el.lhUlt) {
      this.el.lhUlt.innerHTML = `<b>ULTİ</b><span><svg class="icon"><use href="#i-${ult.icon}"/></svg>${ult.name} · ${ult.desc}</span>`;
    }

    const tiles = [
      { icon: "bolt", label: "Hasar", value: `×${stats.damage.toFixed(2)}` },
      { icon: "star", label: "Kritik Şans", value: `%${Math.round(stats.crit * 100)}` },
      { icon: "lens", label: "Işın Genişliği", value: `×${stats.width.toFixed(2)}` },
      { icon: "magnet", label: "Şarj Hızı", value: `×${stats.charge.toFixed(2)}` },
    ];
    this.el.lhStats.innerHTML = tiles.map((t) => `
      <div class="lh-stat"><svg class="icon"><use href="#i-${t.icon}"/></svg><span>${t.label}</span><b>${t.value}</b></div>
    `).join("");

    let html = "";
    for (const cfg of LIGHTHOUSES) {
      const isUnlocked = lanternUnlocked(state, cfg.id);
      const isSelected = cfg.id === selected.id;
      const isEquipped = cfg.id === equipped;
      const lv = lanternLevel(state, cfg.id);
      const color = "#" + cfg.glow.toString(16).padStart(6, "0");
      const lock = isUnlocked ? "" : `<span class="lh-lock"><svg class="icon"><use href="#i-lock"/></svg>${formatNumber(cfg.starCost)}</span>`;
      html += `
        <button class="lh-card ${isSelected ? "selected" : ""} ${isUnlocked ? "" : "locked"} ${isEquipped ? "equipped" : ""}" data-lh="${cfg.id}" style="--lh:${color}" aria-label="${cfg.name} · Sv ${lv}${isUnlocked ? "" : " · kilitli"}">
          <span class="lh-card-orb"><i></i></span>
          <b>${cfg.short}</b>
          <span class="lh-card-lv">${isUnlocked ? `Sv ${lv}` : "Kilitli"}</span>
          ${lock}
          ${isEquipped ? '<span class="lh-equipped-dot" aria-label="Kuşanıldı"></span>' : ""}
        </button>`;
    }
    this.el.lhList.innerHTML = html;

    const equip = this.el.lhEquip;
    if (equip) {
      equip.classList.remove("locked", "poor");
      if (!unlocked) {
        const poor = state.stars < selected.starCost;
        setText(equip, `${formatNumber(selected.starCost)} ★ · AÇ`);
        equip.disabled = poor;
        equip.classList.toggle("poor", poor);
      } else if (equipped === selected.id) {
        setText(equip, "KUŞANILDI");
        equip.disabled = true;
      } else {
        setText(equip, "KUŞAN");
        equip.disabled = false;
      }
    }

    const upgrade = this.el.lhUpgrade;
    if (upgrade) {
      upgrade.classList.remove("poor");
      if (!unlocked) {
        setText(upgrade, "ÖNCE FENERİ AÇ");
        upgrade.disabled = true;
      } else if (level >= LANTERN_MAX_LEVEL) {
        setText(upgrade, "TAM SEVİYE");
        upgrade.disabled = true;
      } else {
        const cost = lanternUpgradeCost(selected.id, level);
        const starPart = cost.stars > 0 ? ` + ${cost.stars} ★` : "";
        setText(upgrade, `GELİŞTİR · ${formatNumber(cost.coins)}${starPart}`);
        const poor = state.coins < cost.coins || state.stars < cost.stars;
        upgrade.disabled = poor;
        upgrade.classList.toggle("poor", poor);
      }
    }
    this.setCoins(state.coins);
    this.setStars(state.stars);
  }

  /* ---------------- bölümler ekranı ---------------- */
  renderLevels(state) {
    const current = Math.max(1, Math.floor(state.level || 1));
    const sectionStart = Math.max(1, Math.floor((current - 1) / 10) * 10 + 1);
    const section = levelInfo(sectionStart);
    const weatherNames = {
      sunset: "SICAK GÜN BATIMI",
      twilight: "BAKIR ALACAKARANLIK",
      aurora: "KUZEY IŞIKLARI",
      storm: "KARA FIRTINA",
    };
    setText(this.el.chapterKicker, `BÖLÜM ${sectionStart}–${sectionStart + 9}`);
    setText(this.el.chapterTitle, weatherNames[section.weather] || "BULUT ROTASI");
    if (this.el.chapterGoals) {
      const goals = levelGoals(current).map((g) => g.label).join(" · ");
      setText(this.el.chapterGoals, `Hedefler: ${goals}`);
    }

    let html = "";
    for (let level = sectionStart; level < sectionStart + 10; level++) {
      const info = levelInfo(level);
      const done = level < current;
      const isCurrent = level === current;
      const locked = level > current;
      const ship = level <= SHIP_ORDER.length ? SHIP_INFO[SHIP_ORDER[level - 1]] : null;
      const cls = ["route-node", done ? "done" : "", isCurrent ? "current" : "", locked ? "locked" : "", info.isStorm ? "storm" : ""].join(" ");
      const badge = ship && !info.isStorm ? `<span class="route-ship">${ship.name}</span>` : "";
      const icon = info.isStorm ? "storm" : done ? "star" : isCurrent ? "lens" : "lock";
      const earned = Math.max(0, Math.min(3, Math.floor(state.levelStars?.[level] || 0)));
      const pips = [0, 1, 2].map((i) => `<i class="${i < earned ? "lit" : ""}">★</i>`).join("");
      html += `
        <button class="${cls}" data-level="${level}" ${locked ? "disabled" : ""} style="--i:${level - sectionStart}">
          <span class="route-spine" aria-hidden="true"><i></i></span>
          <span class="route-card">
            <span class="route-num"><svg class="icon"><use href="#i-${icon}"/></svg><b>${level}</b></span>
            <span class="route-copy">
              <b>${info.isStorm ? "KARA FIRTINA" : info.name.toLocaleUpperCase("tr-TR")}</b>
              <span>${info.isStorm ? "Şimşek fırtınası · Amiral Akıncı" : `${info.required} teslimat${ship ? ` · yeni gemi` : ""}`}</span>
              ${badge}
              <span class="route-stars" aria-label="${earned}/3 yıldız">${pips}</span>
            </span>
            ${done ? '<span class="route-check">✓</span>' : ""}
          </span>
        </button>`;
    }
    this.el.levelPath.innerHTML = html;
    const nextInfo = levelInfo(current);
    setText(this.el.levelsPlayBtn, `BÖLÜM ${current} · ${nextInfo.isStorm ? "FIRTINAYA GİR" : "OYNA"}`);
  }

  setIdleGold(value) {
    setText(this.el.idleGold, formatNumber(Math.floor(value || 0)));
  }

  /* ---------------- hasar sayıları / kalkan parlaması ---------------- */
  damageFloat(screen, text, kind = "normal", label = "") {
    const layer = this.el.damageLayer;
    if (!layer || !screen) return;
    const div = document.createElement("div");
    div.className = `dmg dmg-${kind}`;
    div.style.left = `${screen.x}px`;
    div.style.top = `${screen.y}px`;
    div.innerHTML = label ? `<small>${label}</small><b>${text}</b>` : `<b>${text}</b>`;
    layer.appendChild(div);
    while (layer.children.length > 26) layer.firstChild.remove();
    setTimeout(() => div.remove(), 1150);
  }

  flashShield() {
    const el = this.el.shieldFlash;
    if (!el) return;
    el.classList.remove("on");
    void el.offsetWidth;
    el.classList.add("on");
    setTimeout(() => el.classList.remove("on"), 520);
  }

  /* ---------------- yükleme ---------------- */
  loadingProgress(progress, text, step) {
    const pct = Math.round(clamp(Number(progress) || 0, 0, 1) * 100);
    this.el.loadingBar.style.width = pct + "%";
    this.el.loadingTrack?.setAttribute("aria-valuenow", String(pct));
    setText(this.el.loadingPercent, pct + "%");
    this.el.loading?.classList.remove("failed");

    const phases = ["TAŞLAR", "AHŞAP", "PİRİNÇ", "BULUTLAR", "ADA", "FENER", "HAZIR"];
    const phase = pct >= 100 ? 6 : pct >= 92 ? 5 : pct >= 72 ? 4 : pct >= 55 ? 3 : pct >= 32 ? 2 : pct >= 14 ? 1 : 0;
    setText(
      this.el.loadingStep,
      step || `${String(phase + 1).padStart(2, "0")} / 07 · ${phases[phase]}`,
    );
    if (text) setText(this.el.loadingText, text);
  }

  loadingError(message) {
    clearTimeout(this._loadingTimer);
    clearTimeout(this._loadingHideTimer);
    this.el.loading?.classList.remove("done", "hidden");
    this.el.loading?.classList.add("failed");
    this.el.loading?.setAttribute("aria-busy", "false");
    this.el.loadingBar.style.width = "100%";
    this.el.loadingTrack?.setAttribute("aria-valuenow", "100");
    setText(this.el.loadingPercent, "!");
    setText(this.el.loadingStep, "BAĞLANTI HATASI");
    setText(this.el.loadingText, message);
    this.el.loadingRetry?.classList.remove("hidden");
  }

  hideLoading() {
    if (!this.el.loading || this.el.loading.classList.contains("failed")) return;
    if (this.el.loading.classList.contains("done")) return;
    clearTimeout(this._loadingTimer);
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const wait = Math.max(0, 900 - (now - this._loadingStartedAt));
    this._loadingTimer = setTimeout(() => {
      this.el.loading.setAttribute("aria-busy", "false");
      this.el.loading.classList.add("done");
      this._loadingHideTimer = setTimeout(() => this.el.loading.classList.add("hidden"), 700);
    }, wait);
  }

  /* ---------------- başlık ---------------- */
  showTitle() {
    clearTimeout(this._titleTimer);
    this.el.title.classList.remove("hidden", "done");
    setText(this.el.startBtnLabel, "OYNA");
  }

  hideTitle() {
    this.el.title.classList.add("done");
    clearTimeout(this._titleTimer);
    this._titleTimer = setTimeout(() => this.el.title.classList.add("hidden"), 520);
  }

  showHUD() {
    this.hideScreens();
    this.el.hud.classList.remove("hidden");
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
  }

  hideHUD() {
    this.el.hud.classList.add("hidden");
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
    setText(this.el.battleLevel, info.level);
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
    const pct = Math.min(1, elapsed) * 100;
    this.el.levelBar.style.width = pct.toFixed(1) + "%";
    setText(this.el.levelCount, `${Math.ceil(remaining)} sn`);
    setText(this.el.stormPct, `%${Math.round(elapsed * 100)}`);
    this.el.stormBar.style.width = pct.toFixed(1) + "%";
    setText(this.el.stormTime, `${Math.ceil(remaining)} sn · ışık %${Math.round(continuity * 100)}`);
    if (this.el.stormLineBar) this.el.stormLineBar.style.width = pct.toFixed(1) + "%";
    if (this.el.stormLineTime) setText(this.el.stormLineTime, `${Math.ceil(remaining)} sn · %${Math.round(continuity * 100)}`);
    this.el.stormLine?.classList.toggle("urgent", remaining > 0 && remaining <= 5 && elapsed < 1);
  }

  setWeather(theme) {
    setText(this.el.weatherLabel, theme.name);
    this.weatherIconUse.setAttribute("href", `#i-${theme.icon || "cloud"}`);
    this.el.weatherChip.classList.toggle("storm", theme.id === "storm");
  }

  setStormMode(active) {
    this.el.stormMeter.classList.toggle("hidden", !active);
    this.el.weatherChip.classList.toggle("hidden", active);
    this.el.stormLine?.classList.toggle("hidden", !active);
    if (active) {
      this.el.stormMeter.classList.remove("hidden");
      this.el.weatherChip.classList.add("hidden");
      setText(this.el.stormPct, "%0");
      this.el.stormBar.style.width = "0%";
      setText(this.el.stormTime, "25 sn · ışık %0");
      if (this.el.stormLineBar) this.el.stormLineBar.style.width = "0%";
      if (this.el.stormLineTime) setText(this.el.stormLineTime, "25 sn · %0");
      this.el.stormLine?.classList.remove("urgent");
    } else {
      this.el.stormLine?.classList.remove("urgent");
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

  setCombo(combo, ratio = 0) {
    const chip = this.el.comboChip;
    if (!chip) return;
    if (!(combo >= 2)) {
      chip.classList.add("hidden");
      this.lastCombo = 0;
      return;
    }
    chip.classList.remove("hidden");
    if (combo !== this.lastCombo) {
      setText(this.el.comboLabel, `SERİ ×${combo}`);
      chip.classList.remove("pop");
      void chip.offsetWidth;
      chip.classList.add("pop");
      this.lastCombo = combo;
    }
    chip.classList.toggle("hot", combo >= 5);
    if (this.el.comboBar) this.el.comboBar.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
  }

  setRequest(request) {
    const chip = this.el.requestChip;
    if (!chip) return;
    if (!request || !request.type) {
      chip.classList.add("hidden");
      return;
    }
    const info = SHIP_INFO[request.type];
    const done = Math.min(request.need, request.done || 0);
    chip.classList.remove("hidden");
    chip.classList.toggle("done", done >= request.need);
    setText(this.el.requestName, info ? info.name : "Kargo");
    setText(
      this.el.requestDetail,
      `${done}/${request.need} teslimat · +${formatNumber(request.gold)} altın +${request.stars} yıldız`
    );
    if (this.el.requestBar) this.el.requestBar.style.width = `${clamp(done / Math.max(1, request.need), 0, 1) * 100}%`;
  }

  setSignal(cooldown = 0, active = false) {
    const btn = this.el.signalBtn;
    if (!btn) return;
    const cooling = cooldown > 0;
    btn.classList.toggle("active", active);
    btn.classList.toggle("cooling", cooling && !active);
    btn.disabled = cooling && !active;
    const ratio = cooling ? clamp(1 - cooldown / 18, 0, 1) : 1;
    btn.style.setProperty("--p", String(Math.round(ratio * 100)));
    if (this.el.signalLabel) {
      setText(this.el.signalLabel, active ? "IŞIK!" : cooling ? `${Math.ceil(cooldown)} sn` : "SİNYAL");
    }
  }

  setSignalVisible(visible) {
    if (this.el.signalBtn) this.el.signalBtn.classList.toggle("hidden", !visible);
  }

  setShield(cooldown = 0, active = false) {
    const btn = this.el.shieldBtn;
    if (!btn) return;
    const cooling = cooldown > 0;
    btn.classList.toggle("active", active);
    btn.classList.toggle("cooling", cooling && !active);
    btn.disabled = cooling && !active;
    const ratio = active ? 1 : cooling ? clamp(1 - cooldown / 32, 0, 1) : 1;
    btn.style.setProperty("--p", String(Math.round(ratio * 100)));
    if (this.el.shieldLabel) {
      setText(this.el.shieldLabel, active ? "KORU!" : cooling ? `${Math.ceil(cooldown)} sn` : "KALKAN");
    }
  }

  setShieldVisible(visible) {
    if (this.el.shieldBtn) this.el.shieldBtn.classList.toggle("hidden", !visible);
  }

  setUltimateConfig(cfg) {
    if (!cfg || !this.el.ultBtn) return;
    this.el.ultBtn.title = `${cfg.name} · ${cfg.desc}`;
    const color = Number(cfg.color);
    if (Number.isFinite(color)) this.el.ultBtn.style.setProperty("--ult", `#${color.toString(16).padStart(6, "0")}`);
    if (this.el.ultIcon) this.el.ultIcon.setAttribute("href", `#i-${cfg.icon || "star"}`);
    if (this.el.ultLabel) setText(this.el.ultLabel, "ULTİ");
  }

  setUltimate(charge = 0, ready = false) {
    const btn = this.el.ultBtn;
    if (!btn) return;
    const ratio = clamp(charge, 0, 1);
    const isReady = Boolean(ready) || ratio >= 1;
    btn.classList.toggle("ready", isReady);
    btn.classList.toggle("cooling", !isReady);
    btn.style.setProperty("--p", String(Math.round(ratio * 100)));
    if (this.el.ultBar) this.el.ultBar.style.width = `${Math.round(ratio * 100)}%`;
    if (this.el.ultLabel) setText(this.el.ultLabel, isReady ? "HAZIR!" : "ULTİ");
    btn.setAttribute("aria-label", isReady ? "Fener ultisi hazır. Kullanmak için dokun." : `Fener ultisi şarjı %${Math.round(ratio * 100)}`);
  }

  setUltimateVisible(visible) {
    if (this.el.ultBtn) this.el.ultBtn.classList.toggle("hidden", !visible);
  }

  setReducedMotion(on) {
    const active = Boolean(on);
    document.documentElement?.classList.toggle("reduce-motion", active);
    document.body?.classList.toggle("reduce-motion", active);
    if (this.el.setMotionLabel) setText(this.el.setMotionLabel, active ? "Hareket: Azaltılmış" : "Hareket: Tam");
    this.el.setMotionBtn?.setAttribute("aria-pressed", active ? "true" : "false");
  }

  setHaptics(enabled) {
    const on = enabled !== false;
    if (this.el.setHapticsLabel) setText(this.el.setHapticsLabel, `Titreşim: ${on ? "Açık" : "Kapalı"}`);
    this.el.setHapticsBtn?.setAttribute("aria-pressed", on ? "true" : "false");
  }

  setDaily(daily) {
    const chip = this.el.dailyChip;
    if (!chip) return;
    if (!daily) {
      chip.classList.add("hidden");
      return;
    }
    const done = Math.min(3, Math.max(0, daily.delivered || 0));
    const claimed = Boolean(daily.claimed);
    chip.classList.remove("hidden");
    chip.classList.toggle("done", claimed);
    const streak = daily.streak > 0 ? ` · seri ${daily.streak}` : "";
    setText(
      this.el.dailyDetail,
      claimed
        ? `Tamamlandı · +3 yıldız${streak}`
        : `${done}/3 teslimat · +3 yıldız${streak}`
    );
    if (this.el.dailyBar) this.el.dailyBar.style.width = `${(done / 3) * 100}%`;
  }

  hideDaily() {
    this.el.dailyChip?.classList.add("hidden");
  }

  setLensStun(on) {
    this.el.lensStun?.classList.toggle("on", Boolean(on));
    this.el.lensStun?.setAttribute("aria-hidden", on ? "false" : "true");
  }

  setLightMode(mode) {
    const info = LIGHT_MODES[mode] || LIGHT_MODES.wide;
    const chip = this.el.lightChip;
    if (!chip) return;
    setText(this.el.lightLabel, info.name.toLocaleUpperCase("tr-TR"));
    chip.classList.toggle("focus", info === LIGHT_MODES.focus);
    chip.title = `Işık modu: ${info.name} · ${info.hint}`;
    chip.setAttribute("aria-label", `Işık modu: ${info.name}. Değiştirmek için dokun.`);
    const use = chip.querySelector("use");
    if (use) use.setAttribute("href", `#i-${info.icon}`);
  }

  setMuted(muted) {
    const use = this.el.soundBtn.querySelector("use");
    use.setAttribute("href", muted ? "#i-muted" : "#i-sound");
    this.el.soundBtn.setAttribute("aria-label", muted ? "Sesi aç" : "Sesi kapat");
    const pauseUse = this.el.pauseSoundBtn.querySelector("use");
    if (pauseUse) pauseUse.setAttribute("href", muted ? "#i-muted" : "#i-sound");
    if (this.el.setSoundBtn) {
      const use2 = this.el.setSoundBtn.querySelector("use");
      if (use2) use2.setAttribute("href", muted ? "#i-muted" : "#i-sound");
      setText(this.el.setSoundLabel, muted ? "Ses: Kapalı" : "Ses: Açık");
    }
  }

  setQualityLabel(q) {
    const label = `Grafik: ${q === "high" ? "Yüksek" : "Dengeli"}`;
    setText(this.el.qualityBtn, label);
    if (this.el.setQualityLabel) setText(this.el.setQualityLabel, label);
  }

  showSettings(state) {
    this.setMuted(state.muted);
    this.setQualityLabel(state.quality);
    this.setReducedMotion(state.reduceMotion);
    this.setHaptics(state.haptics);
    this.el.screenTop?.classList.add("hidden");
    this.el.bottomNav?.classList.add("hidden");
    this.el.settingsOverlay?.classList.remove("hidden");
  }

  hideSettings() {
    this.el.settingsOverlay?.classList.add("hidden");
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
      const level = state.stations[key] || 0;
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
      } else if (key === "fuel") {
        sub = level > 0
          ? `Sv ${level} · can ${mods.maxHp} · ışık +%${level * 10}`
          : "Sv 0 · fener canı 100";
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
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
    this.renderMeta(state);
    this.renderCodex(state);
    this.el.workshop.classList.remove("hidden");
  }

  renderCodex(state) {
    if (!this.el.codexList) return;
    const codex = state.codex || {};
    let found = 0;
    let html = "";
    for (const key of SHIP_ORDER) {
      const info = SHIP_INFO[key];
      const n = codex[key] || 0;
      if (n > 0) found++;
      const color = "#" + info.color.toString(16).padStart(6, "0");
      html += `
        <div class="codex-card ${n > 0 ? "found" : ""}">
          <span class="codex-dot" style="--ship:${color}"><svg class="icon"><use href="#i-ship"/></svg></span>
          <div class="codex-text">
            <b>${n > 0 ? info.name : "???"}</b>
            <span>${n > 0 ? `${formatNumber(n)} teslimat · ${formatNumber(info.reward)} altın` : `Bölüm ${info.unlock} · ${formatNumber(info.reward)} altın`}</span>
          </div>
        </div>`;
    }
    this.el.codexList.innerHTML = html;
    const complete = Boolean(state.codexComplete) || found >= SHIP_ORDER.length;
    setText(this.el.codexCount, `${found}/${SHIP_ORDER.length}${complete ? " · +%12 altın" : ""}`);
    this.el.codexCount?.classList.toggle("complete", complete);
  }

  hideWorkshop() {
    this.el.workshop.classList.add("hidden");
  }

  /* ---------------- güç kartları ---------------- */
  showPowerCards(ids, level, onPick) {
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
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
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
    setText(this.el.rewardGold, "+" + formatNumber(gold));
    setText(this.el.rewardStars, "+" + formatNumber(stars));
    setText(this.el.rewardLight, `%${Math.round(continuity * 100)}`);
    setText(this.el.rewardMessage, `Bu fırtınada ${delivered} gemiye altın taşıdın. Işığını zamanın %${Math.round(continuity * 100)}'inde gemilerin üzerinde tuttun.`);
    this.el.rewardOverlay.classList.remove("hidden");
  }

  hideReward() {
    this.el.rewardOverlay.classList.add("hidden");
  }

  showLevelResult(result) {
    if (!result) return;
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
    this.el.hud?.classList.add("hidden");
    setText(this.el.resultTitle, `BÖLÜM ${result.level}`);
    setText(this.el.resultSub, result.best > result.earned
      ? `Bu tur ${result.earned}/3 · en iyi ${result.best}/3 korunuyor.`
      : result.earned === 3
        ? "Kusursuz! Üç hedefi de tamamladın."
        : `Bu tur ${result.earned}/3 · diğer hedefleri de dene.`);
    const stars = [0, 1, 2].map((i) => `<span class="result-star ${i < result.earned ? "lit" : ""}">★</span>`).join("");
    this.el.resultStars.innerHTML = stars;
    this.el.resultStars.setAttribute("aria-label", `${result.earned}/3 yıldız`);
    this.el.resultGoals.innerHTML = (result.goals || []).map((g) => `
      <li class="${g.met ? "met" : ""}">
        <span class="goal-mark">${g.met ? "✓" : "·"}</span>
        <span>${g.label}</span>
      </li>
    `).join("");
    this.el.levelResult.classList.remove("hidden");
  }

  hideLevelResult() {
    this.el.levelResult?.classList.add("hidden");
  }

  /* ---------------- fener canı / akıncı savunması ---------------- */
  setHull(hp, max, repairCost = 0, coins = 0) {
    const line = this.el.hullLine;
    if (!line) return;
    line.classList.remove("hidden");
    const ratio = clamp(max > 0 ? hp / max : 1, 0, 1);
    if (this.el.hullBar) this.el.hullBar.style.width = `${(ratio * 100).toFixed(1)}%`;
    if (this.el.hullText) setText(this.el.hullText, `${Math.max(0, Math.ceil(hp))}`);
    line.title = `Fener canı ${Math.max(0, Math.ceil(hp))}/${Math.round(max)}`;
    line.classList.toggle("hurt", ratio < 0.35);
    this.setDanger(ratio < 0.35);
    const canRepair = hp < max && repairCost > 0;
    if (this.el.repairBtn) {
      this.el.repairBtn.style.display = canRepair ? "" : "none";
      this.el.repairBtn.disabled = !canRepair || coins < repairCost;
    }
    if (this.el.repairCost) setText(this.el.repairCost, formatNumber(repairCost));
  }

  flashHull() {
    const line = this.el.hullLine;
    if (!line) return;
    line.classList.remove("hit");
    void line.offsetWidth;
    line.classList.add("hit");
    setTimeout(() => line.classList.remove("hit"), 320);
  }

  hideHull() {
    this.el.hullLine?.classList.add("hidden");
    this.setDanger(false);
  }

  setDanger(on) {
    this.el.dangerVignette?.classList.toggle("on", Boolean(on));
  }

  /* ---------------- fener söndü ---------------- */
  showDefeat({ level = 1, coins = 0, tower = 0 } = {}) {
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
    setText(this.el.defeatLevel, level);
    setText(this.el.defeatCoins, formatNumber(coins));
    setText(this.el.defeatTower, tower > 0 ? `Sv ${tower}` : "Yok");
    this.el.defeatOverlay.classList.remove("hidden");
    this.setDanger(true);
  }

  hideDefeat() {
    this.el.defeatOverlay.classList.add("hidden");
    this.setDanger(false);
  }

  /* ---------------- duraklat ---------------- */
  showPause(state, level) {
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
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
    this.el.bottomNav?.classList.add("hidden");
    this.el.screenTop?.classList.add("hidden");
    this.el.howto.classList.remove("hidden");
  }

  hideHowto() {
    this.el.howto.classList.add("hidden");
  }

  /* ---------------- uçan etiketler / bildirim ---------------- */
  floater(text, screen, kind = "gold") {
    const div = document.createElement("div");
    const extra = kind === "star" ? " star" : kind === "urgent" ? " urgent" : "";
    div.className = "floater" + extra;
    const icon = kind === "star" ? "star" : kind === "urgent" ? "bolt" : "coin";
    div.innerHTML = `<svg class="icon"><use href="#i-${icon}"/></svg><span>${text}</span>`;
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

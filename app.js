'use strict';

const APP_SLUG = 'sand-glass';
const OFFICIAL_URL = 'https://peterkuo.github.io/sand-glass/';
const LANG_KEY = 'sand-glass.language';
const STATE_KEY = 'sand-glass.state';
const PRESETS = Object.freeze([1, 3, 5, 15, 25]);
const PRESET_IDS = Object.freeze({ 1: 'preset1', 3: 'preset3', 5: 'preset5', 15: 'preset15', 25: 'preset25' });
const SAND_KEYS = Object.freeze(['silica', 'iron', 'amber']);
const SAND_IDS = Object.freeze({ silica: 'sandSilica', iron: 'sandIron', amber: 'sandAmber' });
const SCHEMA_VERSION = 1;

const SAND_PALETTES = Object.freeze({
  silica: {
    base: '#d8d0c1',
    light: '#f5f1e8',
    mid: '#c6bcab',
    shadow: '#8a8172',
    stream: '#ebe5d8',
    specks: ['#fcfaf4', '#afa695', '#e4ddd0', '#7e7567'],
    innerTint: 'rgba(68, 63, 56, 0.22)',
    innerBack: 'rgba(62, 57, 50, 0.14)'
  },
  iron: {
    base: '#232528',
    light: '#45484c',
    mid: '#202225',
    shadow: '#101113',
    stream: '#2d3034',
    specks: ['#5f646b', '#141517', '#35383d', '#767b82'],
    innerTint: 'rgba(255, 255, 255, 0.18)',
    innerBack: 'rgba(255, 255, 255, 0.04)'
  },
  amber: {
    base: '#c49b57',
    light: '#e3c485',
    mid: '#b98e49',
    shadow: '#835e29',
    stream: '#d5b06d',
    specks: ['#f0d7a0', '#8f672d', '#cfa866', '#6f4e1f'],
    innerTint: 'rgba(255, 252, 244, 0.2)',
    innerBack: 'rgba(130, 110, 75, 0.05)'
  }
});

const el = id => document.getElementById(id);
const language = el('language');
const dialog = el('helpDialog');
const canvas = el('hourglass');
const ctx = canvas.getContext('2d');
const stateNote = el('stateNote');
const toastEl = el('toast');
const flipBtn = el('flipBtn');
const motionBtn = el('motionBtn');
const muteBtn = el('muteBtn');
const pauseBtn = el('pauseBtn');
const motionToggle = el('motionToggle');
const motionStatus = el('motionStatus');
const chimeToggle = el('chimeToggle');
const resetBtn = el('resetBtn');
const shareBtn = el('shareBtn');
const wakeNote = el('wakeNote');

// Global error escape hatch (never leave a frozen dead screen)
function showFatalBanner() {
  const banner = el('fatalError');
  if (banner) banner.hidden = false;
}
window.addEventListener('error', () => { showFatalBanner(); });
window.addEventListener('unhandledrejection', () => { showFatalBanner(); });
el('fatalReset').onclick = () => {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(LANG_KEY);
  } catch {}
  const banner = el('fatalError');
  if (banner) banner.hidden = true;
  prefs.minutes = 5;
  prefs.sand = 'amber';
  prefs.muted = false;
  prefs.chime = true;
  prefs.motionEnabled = false;
  activeMinutes = 5;
  activeSand = 'amber';
  progress = 0;
  running = true;
  manualTiltDeg = 0;
  targetTiltDeg = 0;
  resetParticles();
  translate();
  ensureLoop();
};

// Safe persistence (direct calls keep history.mjs isolation clean)
function loadPrefs() {
  const defaults = { schemaVersion: SCHEMA_VERSION, minutes: 5, sand: 'amber', muted: false, chime: true, motionEnabled: false };
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      schemaVersion: SCHEMA_VERSION,
      minutes: PRESETS.includes(Number(parsed.minutes)) ? Number(parsed.minutes) : defaults.minutes,
      sand: SAND_KEYS.includes(parsed.sand) ? parsed.sand : defaults.sand,
      muted: Boolean(parsed.muted),
      chime: parsed.chime !== false,
      motionEnabled: Boolean(parsed.motionEnabled)
    };
  } catch {
    return defaults;
  }
}

function savePrefs() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      minutes: prefs.minutes,
      sand: prefs.sand,
      muted: prefs.muted,
      chime: prefs.chime,
      motionEnabled: prefs.motionEnabled
    }));
  } catch {}
}

// Parse optional hash preset (#min=15&sand=iron) without overwriting saved preferences
function parseHashPreset() {
  const out = {};
  const raw = location.hash ? location.hash.slice(1) : '';
  if (!raw) return out;
  const params = new URLSearchParams(raw);
  const m = Number(params.get('min'));
  if (PRESETS.includes(m)) out.minutes = m;
  const s = params.get('sand');
  if (SAND_KEYS.includes(s)) out.sand = s;
  return out;
}

const prefs = loadPrefs();
const hashPreset = parseHashPreset();
let activeMinutes = hashPreset.minutes ?? prefs.minutes;
let activeSand = hashPreset.sand ?? prefs.sand;

// Core simulation state
let progress = 0;          // 0 = full top, 1 = completely drained to bottom
let running = true;        // flows naturally on open ("first screen 1s ready")
let flipAngle = 0;         // visual flip rotation (radians), animates to 0
let flipStart = 0;
let flipFrom = 0;
const FLIP_MS = 620;

let targetTiltDeg = 0;     // smoothed desired tilt angle (-75..75 deg)
let tiltDeg = 0;           // current rendered tilt angle
let manualTiltDeg = 0;     // desktop arrow-key / pointer drag tilt
let dragStartX = null;
let dragBaseTilt = 0;
let sensorActive = false;
let sensorStateKey = 'motionOff';
let invertSince = 0;
let lastAutoFlipAt = 0;
let deviceOrientationUp = true;
let wakeLock = null;
let rafId = null;
let lastFrameMs = 0;
let hiddenAtMs = null;
let toastTimer = null;
let undoState = null;
let showMotionHint = false;
let motionHintTimer = null;

// Exposes flowing guard for site.js manual update safety
function isSandFlowing() {
  return running && progress < 1;
}

// Language setup
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars) {
  const dict = messages[currentLang()] || messages.en;
  let s = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', String(v));
  }
  return s;
}

// Safely render bold segments (**...**) without innerHTML
function setFormattedText(node, raw) {
  node.textContent = '';
  const parts = String(raw).split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.appendChild(strong);
    } else if (part) {
      node.appendChild(document.createTextNode(part));
    }
  }
}

function translate() {
  const code = currentLang();
  const dict = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appName;
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    const text = dict[key] ?? messages.en[key];
    if (typeof text !== 'string') continue;
    if (key.startsWith('guide')) setFormattedText(node, text);
    else node.textContent = text;
  }
  el('presets').setAttribute('aria-label', dict.durationLabel);
  el('sandPicker').setAttribute('aria-label', dict.sandPickerLabel);
  flipBtn.setAttribute('aria-label', dict.flipLabel);
  for (const min of PRESETS) {
    const btn = el(PRESET_IDS[min]);
    btn.setAttribute('aria-label', t('presetLabel', { n: min }));
  }
  el(SAND_IDS.silica).setAttribute('aria-label', dict.sandSilica);
  el(SAND_IDS.iron).setAttribute('aria-label', dict.sandIron);
  el(SAND_IDS.amber).setAttribute('aria-label', dict.sandAmber);
  canvas.setAttribute('aria-label', dict.appName);
  const fb = el('feedback');
  if (fb) {
    const params = new URLSearchParams({ app: APP_SLUG, v: RELEASE, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  syncControlUI();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!choice) translate(); });

// Toast helper (Top-Layer popover with fallback, never shifts layout)
function hideToast() {
  clearTimeout(toastTimer);
  try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
  toastEl.hidden = true;
}

function showToast(text, actionLabel, onAction) {
  clearTimeout(toastTimer);
  toastEl.textContent = '';
  toastEl.appendChild(document.createTextNode(text));
  if (actionLabel && onAction) {
    const spacer = document.createTextNode('  ');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.style.cssText = 'min-height:32px;min-width:auto;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,0.22);color:#fff;font-size:0.84rem;pointer-events:auto;';
    btn.onclick = () => {
      onAction();
      hideToast();
    };
    toastEl.appendChild(spacer);
    toastEl.appendChild(btn);
    toastEl.style.pointerEvents = 'auto';
  } else {
    toastEl.style.pointerEvents = 'none';
  }
  toastEl.hidden = false;
  try { if (typeof toastEl.showPopover === 'function') toastEl.showPopover(); } catch {}
  toastTimer = setTimeout(hideToast, actionLabel ? 3600 : 1800);
}

// Wake Lock (native only — strictly zero silent audio keep-awake)
async function syncWakeLock() {
  const want = running && progress < 1 && document.visibilityState === 'visible';
  if (!('wakeLock' in navigator)) {
    wakeNote.textContent = t('wakeUnsupported');
    return;
  }
  wakeNote.textContent = t('wakeActive');
  if (want && !wakeLock) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLock = lock;
      lock.addEventListener('release', () => {
        if (wakeLock === lock) wakeLock = null;
      });
    } catch { /* Permission or low-battery refusal is non-fatal */ }
  } else if (!want && wakeLock) {
    try { await wakeLock.release(); } catch {}
    wakeLock = null;
  }
}

// Procedural subtle sand audio (strictly active ONLY while flowing & unmuted)
const sandAudio = {
  ctx: null,
  gain: null,
  filter: null,
  source: null,
  unlocked: false,

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ac = new AC();
      const bufferLen = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, bufferLen, ac.sampleRate);
      const ch = buf.getChannelData(0);
      // Sparse mineral grain noise: tiny delicate ticks blended with airy pink floor
      let last = 0;
      for (let i = 0; i < bufferLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.08 * white) / 1.08;
        const grain = Math.random() > 0.991 ? (Math.random() * 2 - 1) * 0.85 : 0;
        const shimmer = Math.random() > 0.997 ? (Math.random() * 2 - 1) * 1.1 : 0;
        ch[i] = (last * 0.16 + white * 0.09 + grain * 0.24 + shimmer * 0.2) * 0.55;
      }
      const noiseNode = ac.createBufferSource();
      noiseNode.buffer = buf;
      noiseNode.loop = true;

      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2100;
      hp.Q.value = 0.7;

      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 4600;
      bp.Q.value = 0.85;

      const gain = ac.createGain();
      gain.gain.value = 0;

      noiseNode.connect(hp);
      hp.connect(bp);
      bp.connect(gain);
      gain.connect(ac.destination);
      noiseNode.start();

      this.ctx = ac;
      this.source = noiseNode;
      this.filter = bp;
      this.gain = gain;
      return ac;
    } catch {
      return null;
    }
  },

  unlock() {
    this.unlocked = true;
    const ac = this.ensure();
    if (ac && ac.state === 'suspended' && !prefs.muted && running && progress < 1) {
      ac.resume().catch(() => {});
    }
  },

  update(flowFactor) {
    if (!this.ctx || !this.gain) return;
    const audible = this.unlocked && !prefs.muted && running && progress < 1 &&
      flowFactor > 0.02 && document.visibilityState === 'visible';
    const targetGain = audible ? 0.015 + 0.045 * flowFactor : 0;
    const now = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(targetGain, now, audible ? 0.08 : 0.05);
    if (this.filter) {
      this.filter.frequency.setTargetAtTime(3800 + 1400 * flowFactor, now, 0.12);
    }
    if (!audible && this.ctx.state === 'running' && targetGain === 0 && this.gain.gain.value < 0.001) {
      this.ctx.suspend().catch(() => {});
    } else if (audible && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  playChime() {
    if (!this.unlocked || prefs.muted || !prefs.chime || document.visibilityState !== 'visible') return;
    const ac = this.ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const now = ac.currentTime;
    for (const [freq, amp, dur] of [[1046.5, 0.045, 1.35], [2093, 0.018, 0.9]]) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(amp, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  },

  suspend() {
    if (!this.ctx) return;
    try {
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } catch {}
  },

  close() {
    if (!this.ctx) return;
    try {
      this.source?.stop();
      this.ctx.close().catch(() => {});
    } catch {}
    this.ctx = null;
    this.source = null;
    this.filter = null;
    this.gain = null;
  }
};

// First user gesture unlocks Web Audio politely without disturbing silent state
window.addEventListener('pointerdown', () => { sandAudio.unlock(); }, { once: true, passive: true });
window.addEventListener('keydown', () => { sandAudio.unlock(); }, { once: true });

// Hourglass geometry & exact area-integral volume lookup table
const LUT_N = 200;
function bulbHalfWidthNorm(v) {
  const av = Math.min(1, Math.abs(v));
  // Smooth waist transitioning to gracefully rounded blown-glass bulbs
  const t = Math.pow(av, 0.8);
  return 0.062 + 0.425 * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

// Precompute cumulative cross-sectional area from neck (0) to bulb end (1)
// Note: we use area ~ r^2 (3D rotational volume intuition) for ultra-authentic level speed!
const AREA_LUT = new Float64Array(LUT_N + 1);
let TOTAL_VOL = 0;
for (let i = 1; i <= LUT_N; i++) {
  const v0 = (i - 1) / LUT_N;
  const v1 = i / LUT_N;
  const r0 = bulbHalfWidthNorm(v0);
  const r1 = bulbHalfWidthNorm(v1);
  // 2D-3D hybrid weighting makes upper/lower sand visually balanced & physically convincing
  const slice = 0.5 * (Math.pow(r0, 1.55) + Math.pow(r1, 1.55)) * (v1 - v0);
  TOTAL_VOL += slice;
  AREA_LUT[i] = TOTAL_VOL;
}
for (let i = 0; i <= LUT_N; i++) AREA_LUT[i] /= TOTAL_VOL;

// Given fill fraction from neck toward cap (0..1), return normalized distance v from neck (0..1)
function levelFromNeck(frac) {
  const f = Math.max(0, Math.min(1, frac));
  let lo = 0, hi = LUT_N;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (AREA_LUT[mid] < f) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) return 0;
  const a0 = AREA_LUT[lo - 1];
  const a1 = AREA_LUT[lo];
  const t = a1 > a0 ? (f - a0) / (a1 - a0) : 0;
  return (lo - 1 + t) / LUT_N;
}

// Given fill fraction from outer cap inward toward neck (0..1), return normalized distance v from neck
function levelFromCap(frac) {
  return levelFromNeck(1 - Math.max(0, Math.min(1, frac)));
}

// Procedural grain texture cache (offscreen canvas per sand color)
const textureCache = new Map();
function getSandPattern(sandKey) {
  if (textureCache.has(sandKey)) return textureCache.get(sandKey);
  const p = SAND_PALETTES[sandKey];
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const g = tile.getContext('2d');
  g.fillStyle = p.base;
  g.fillRect(0, 0, 96, 96);
  // Deterministic pseudo-random mineral speckles for authentic organic grit
  let seed = sandKey === 'silica' ? 1337 : sandKey === 'iron' ? 7331 : 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 620; i++) {
    g.fillStyle = p.specks[i % p.specks.length];
    g.globalAlpha = 0.25 + rand() * 0.45;
    const x = Math.floor(rand() * 96);
    const y = Math.floor(rand() * 96);
    const s = rand() > 0.85 ? 2 : 1;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  const pattern = ctx.createPattern(tile, 'repeat');
  textureCache.set(sandKey, pattern);
  return pattern;
}

// Lightweight falling grain particle pool (zero GC allocations per frame)
const MAX_PARTICLES = 180;
const particles = Array.from({ length: MAX_PARTICLES }, () => ({
  active: false, x: 0, y: 0, vx: 0, vy: 0, size: 1, alpha: 1, life: 0, maxLife: 1, splash: false, bright: false
}));
let spawnAccum = 0;

function resetParticles() {
  for (const pt of particles) pt.active = false;
  spawnAccum = 0;
}

function spawnFallingGrain(flowFactor, tiltRad, sandBottomY, neckR) {
  for (const pt of particles) {
    if (pt.active) continue;
    pt.active = true;
    pt.splash = false;
    pt.x = (Math.random() - 0.5) * neckR * 0.9;
    pt.y = 0.015;
    // Redirect slightly with gravity relative to rotated glass frame
    pt.vx = (Math.random() - 0.5) * 0.04;
    pt.vy = 0.35 + Math.random() * 0.35 * flowFactor;
    pt.size = 0.9 + Math.random() * 1.4;
    pt.alpha = 0.45 + Math.random() * 0.5;
    pt.bright = Math.random() > 0.5;
    pt.life = 0;
    pt.maxLife = Math.max(0.25, (sandBottomY + 0.25) / 1.1);
    return;
  }
}

function spawnSplash(x, y, gravSin) {
  let spawned = 0;
  for (const pt of particles) {
    if (pt.active) continue;
    const dir = Math.random() < 0.5 ? -1 : 1;
    pt.active = true;
    pt.splash = true;
    pt.x = x + (Math.random() - 0.5) * 0.025;
    pt.y = y;
    pt.vx = dir * (0.08 + Math.random() * 0.18) + gravSin * 0.14;
    pt.vy = -(0.06 + Math.random() * 0.14);
    pt.size = 0.8 + Math.random() * 1.1;
    pt.alpha = 0.65;
    pt.life = 0;
    pt.maxLife = 0.24 + Math.random() * 0.22;
    if (++spawned >= 2) return;
  }
}

// Compute flow rate modifier from tilt angle
function flowRateForTilt(deg) {
  const absDeg = Math.abs(deg);
  if (absDeg >= 72) return 0;
  if (absDeg <= 5) return 1;
  const norm = absDeg / 72;
  return Math.max(0.08, Math.cos(norm * Math.PI * 0.5));
}

// Resize canvas sharply with DPR capped at 2.5
let viewW = 360;
let viewH = 440;
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  viewW = rect.width;
  viewH = rect.height;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

// Build hourglass outer/inner glass path helper
function traceBulbPath(c, halfH, scaleW) {
  const steps = 64;
  c.beginPath();
  for (let i = -steps; i <= steps; i++) {
    const v = i / steps;
    const x = bulbHalfWidthNorm(v) * scaleW;
    const y = v * halfH;
    if (i === -steps) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  for (let i = steps; i >= -steps; i--) {
    const v = i / steps;
    const x = -bulbHalfWidthNorm(v) * scaleW;
    const y = v * halfH;
    c.lineTo(x, y);
  }
  c.closePath();
}

function drawRoundedRect(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function renderHourglass(dt, flowFactor) {
  if (!ctx || !viewW || !viewH) return;
  ctx.clearRect(0, 0, viewW, viewH);

  const pal = SAND_PALETTES[activeSand];
  const sandPattern = getSandPattern(activeSand);
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;

  // Frame size generously scaled to viewport while keeping safe rotation margin
  const maxUnit = Math.min(viewH * 0.41, viewW * 0.62);
  const halfH = Math.max(82, maxUnit);
  const scaleW = halfH * 0.92;
  const capW = scaleW * 1.1;
  const capH = Math.max(12, halfH * 0.088);

  // Subtle ambient contact shadow underneath hourglass
  ctx.save();
  ctx.translate(cx, cy + halfH + capH + 14);
  const shadowGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, capW * 0.56);
  shadowGrad.addColorStop(0, 'rgba(42, 37, 30, 0.16)');
  shadowGrad.addColorStop(1, 'rgba(42, 37, 30, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.scale(1, 0.2);
  ctx.beginPath();
  ctx.arc(0, 0, capW * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gentle rotation combining visual flip + subtle live physical tilt cue (up to ±12° visually)
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const visualTilt = Math.max(-14, Math.min(14, tiltDeg * 0.28)) * Math.PI / 180;
  const rot = flipAngle + visualTilt;
  // Relative angle between true Earth gravity and the clockwise-rotated glass axis
  const gravSin = Math.sin(tiltRad * 0.42);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // 1. Subtle interior borosilicate glass backdrop
  traceBulbPath(ctx, halfH, scaleW);
  const glassFill = ctx.createLinearGradient(-scaleW * 0.5, -halfH, scaleW * 0.5, halfH);
  glassFill.addColorStop(0, pal.innerTint);
  glassFill.addColorStop(0.32, pal.innerBack);
  glassFill.addColorStop(0.7, 'rgba(255, 255, 255, 0.02)');
  glassFill.addColorStop(1, pal.innerTint);
  ctx.fillStyle = glassFill;
  ctx.fill();

  // 2. Clipped sand interior (upper funnel + falling stream + lower mound)
  ctx.save();
  traceBulbPath(ctx, halfH, scaleW);
  ctx.clip();

  // Slope driven by real angle of repose + phone tilt (capped realistically at ~30°)
  const slopeTilt = Math.tan(Math.max(-0.5, Math.min(0.5, -tiltRad * 0.58)));

  // Upper bulb sand (fraction remaining = 1 - progress)
  const topFrac = Math.max(0, 1 - progress);
  if (topFrac > 0.002) {
    // Bottom of top sand sits right at neck (v = 0); top surface moves down toward neck as it drains
    const vSurface = -levelFromNeck(topFrac);
    const ySurf = vSurface * halfH;
    const dimple = flowFactor > 0.02 && running && topFrac > 0.02
      ? Math.min(halfH * 0.12, (0.04 + 0.075 * topFrac) * halfH * flowFactor)
      : 0;
    const topMaxW = scaleW * 0.65;
    const tiltDrop = slopeTilt * topMaxW * 0.55;

    ctx.beginPath();
    ctx.moveTo(-topMaxW, ySurf - tiltDrop);
    // Smooth concave funnel dipping toward neck when flowing
    const funnelShift = gravSin * scaleW * 0.06;
    ctx.quadraticCurveTo(funnelShift, ySurf + dimple * 1.45, topMaxW, ySurf + tiltDrop);
    ctx.lineTo(topMaxW, 4);
    ctx.lineTo(-topMaxW, 4);
    ctx.closePath();

    ctx.fillStyle = sandPattern;
    ctx.fill();

    // Directional lighting across curved upper sand mass
    const shadeTop = ctx.createLinearGradient(-scaleW * 0.45, ySurf, scaleW * 0.45, 0);
    shadeTop.addColorStop(0, 'rgba(255, 252, 244, 0.24)');
    shadeTop.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    shadeTop.addColorStop(1, 'rgba(30, 24, 18, 0.24)');
    ctx.fillStyle = shadeTop;
    ctx.fill();

    // Soft top crest rim highlight
    ctx.strokeStyle = pal.light;
    ctx.globalAlpha = activeSand === 'iron' ? 0.35 : 0.65;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-topMaxW, ySurf - tiltDrop);
    ctx.quadraticCurveTo(funnelShift, ySurf + dimple * 1.45, topMaxW, ySurf + tiltDrop);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Lower bulb sand mound (fraction accumulated = progress)
  const botFrac = Math.max(0, progress);
  let apexY = halfH;
  let apexX = gravSin * scaleW * 0.24;
  if (botFrac > 0.002) {
    const vBase = levelFromCap(botFrac); // distance from neck down to sand edge
    const yEdge = vBase * halfH;
    const coneH = botFrac < 0.96
      ? Math.min(halfH * 0.28, (0.045 + 0.22 * Math.sin(botFrac * Math.PI * 0.86)) * halfH)
      : (1 - botFrac) * halfH * 2.5;
    apexY = Math.max(halfH * 0.08, yEdge - coneH * 0.72);
    const botMaxW = scaleW * 0.65;
    const tiltShiftY = slopeTilt * botMaxW * 0.55;
    const edgeShiftX = Math.max(-scaleW * 0.18, Math.min(scaleW * 0.18, apexX));
    apexX = edgeShiftX;

    const yLeft = Math.min(halfH + 8, yEdge + coneH * 0.28 - tiltShiftY);
    const yRight = Math.min(halfH + 8, yEdge + coneH * 0.28 + tiltShiftY);

    ctx.beginPath();
    ctx.moveTo(-botMaxW, yLeft);
    ctx.quadraticCurveTo(apexX - scaleW * 0.16, apexY + coneH * 0.22, apexX, apexY);
    ctx.quadraticCurveTo(apexX + scaleW * 0.16, apexY + coneH * 0.22, botMaxW, yRight);
    ctx.lineTo(botMaxW, halfH + 10);
    ctx.lineTo(-botMaxW, halfH + 10);
    ctx.closePath();

    ctx.fillStyle = sandPattern;
    ctx.fill();

    // Sculpted conical shadow side gives unmistakable 3D mineral volume
    const shadeBot = ctx.createLinearGradient(-scaleW * 0.45, apexY, scaleW * 0.45, halfH);
    shadeBot.addColorStop(0, 'rgba(255, 252, 244, 0.22)');
    shadeBot.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
    shadeBot.addColorStop(1, 'rgba(25, 20, 15, 0.26)');
    ctx.fillStyle = shadeBot;
    ctx.fill();

    // Soft bright slope highlight toward light source (top-left)
    ctx.strokeStyle = pal.light;
    ctx.globalAlpha = activeSand === 'iron' ? 0.3 : 0.6;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-botMaxW, yLeft);
    ctx.quadraticCurveTo(apexX - scaleW * 0.16, apexY + coneH * 0.22, apexX, apexY);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Falling slender sand stream & particle simulation
  const isPouring = running && progress < 1 && flowFactor > 0.02 && flipAngle < 0.35 && flipAngle > -0.35;
  const neckPxR = bulbHalfWidthNorm(0) * scaleW;
  const targetYNorm = apexY / halfH;

  if (isPouring) {
    // Core delicate stream filament curving toward true gravity inside the glass
    const streamW = Math.max(1.2, neckPxR * 0.36 * (0.5 + 0.5 * flowFactor));
    const impactX = Math.max(-scaleW * 0.24, Math.min(scaleW * 0.24, gravSin * scaleW * 0.24));
    ctx.save();
    ctx.strokeStyle = pal.stream;
    ctx.lineWidth = streamW;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.72 * Math.min(1, flowFactor * 1.15);
    ctx.beginPath();
    ctx.moveTo(0, -halfH * 0.02);
    ctx.quadraticCurveTo(impactX * 0.42, apexY * 0.48, impactX, apexY + 2);
    ctx.stroke();
    ctx.restore();

    // Spawn micro-grains proportional to flow rate
    spawnAccum += dt * (46 + 44 * flowFactor);
    while (spawnAccum >= 1) {
      spawnAccum -= 1;
      spawnFallingGrain(flowFactor, tiltRad, targetYNorm, neckPxR / scaleW);
    }
  }

  // Update & render lightweight falling and splashing mineral specks
  for (const pt of particles) {
    if (!pt.active) continue;
    pt.life += dt;
    if (pt.life >= pt.maxLife) {
      pt.active = false;
      continue;
    }
    const gForce = pt.splash ? 1.55 : 2.1;
    pt.vx += gravSin * 0.95 * dt;
    pt.vy += gForce * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;

    const px = pt.x * scaleW;
    const py = pt.y * halfH;
    if (!pt.splash && py >= apexY) {
      if (Math.random() < 0.42) spawnSplash(pt.x, apexY / halfH, gravSin);
      pt.active = false;
      continue;
    }
    const fade = 1 - pt.life / pt.maxLife;
    ctx.globalAlpha = pt.alpha * fade;
    ctx.fillStyle = (pt.splash || pt.bright) ? pal.light : pal.mid;
    ctx.fillRect(px - pt.size * 0.5, py - pt.size * 0.5, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  ctx.restore(); // end bulb clip

  // 3. Crisp borosilicate glass outer wall & delicate optical highlights
  traceBulbPath(ctx, halfH, scaleW);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();

  traceBulbPath(ctx, halfH, scaleW);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(58, 52, 44, 0.34)';
  ctx.stroke();

  // Left curved studio window reflection streak
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const frac = 0.22 + (i / 18) * 0.58;
      const v = sign * frac;
      const x = -bulbHalfWidthNorm(v) * scaleW * 0.78;
      const y = v * halfH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.6;
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const frac = 0.32 + (i / 12) * 0.42;
      const v = sign * frac;
      const x = bulbHalfWidthNorm(v) * scaleW * 0.83;
      const y = v * halfH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 4. Turned matte walnut/ash minimalist end caps (top & bottom)
  for (const sign of [-1, 1]) {
    // Subtle flat glass shadow & cap rim where bulb enters turned wood
    const capY = sign === -1 ? -halfH - capH + 1 : halfH - 1;
    drawRoundedRect(ctx, -capW * 0.5, capY, capW, capH, 5);
    const woodGrad = ctx.createLinearGradient(0, capY, 0, capY + capH);
    woodGrad.addColorStop(0, '#6a5b4a');
    woodGrad.addColorStop(0.28, '#54473a');
    woodGrad.addColorStop(1, '#3b3127');
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // Fine top bevel gleam
    ctx.strokeStyle = 'rgba(255, 245, 230, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-capW * 0.47, capY + 1.5);
    ctx.lineTo(capW * 0.47, capY + 1.5);
    ctx.stroke();

    // Subtle seat contact shadow where glass enters wooden cap
    ctx.strokeStyle = 'rgba(24, 19, 14, 0.26)';
    ctx.lineWidth = 1.6;
    const seatY = sign === -1 ? capY + capH : capY;
    ctx.beginPath();
    ctx.moveTo(-scaleW * 0.485, seatY);
    ctx.lineTo(scaleW * 0.485, seatY);
    ctx.stroke();
  }

  ctx.restore(); // end rotation
}

// UI synchronization (never shifts layout)
function syncControlUI() {
  for (const min of PRESETS) {
    el(PRESET_IDS[min]).setAttribute('aria-pressed', String(activeMinutes === min));
  }
  for (const key of SAND_KEYS) {
    el(SAND_IDS[key]).setAttribute('aria-pressed', String(activeSand === key));
  }
  muteBtn.setAttribute('aria-pressed', String(prefs.muted));
  muteBtn.setAttribute('aria-label', t(prefs.muted ? 'unmuteLabel' : 'muteLabel'));
  el('iconSoundOn').hidden = prefs.muted;
  el('iconSoundOff').hidden = !prefs.muted;

  const isPaused = !running && progress < 1;
  pauseBtn.setAttribute('aria-pressed', String(isPaused));
  pauseBtn.setAttribute('aria-label', t(isPaused ? 'resumeLabel' : 'pauseLabel'));
  el('iconPause').hidden = isPaused;
  el('iconPlay').hidden = !isPaused;

  flipBtn.classList.toggle('complete-pulse', progress >= 1);

  motionBtn.setAttribute('aria-pressed', String(sensorActive));
  motionBtn.setAttribute('aria-label', t(sensorActive ? 'motionBtnDisable' : 'motionBtnEnable'));

  motionToggle.setAttribute('aria-pressed', String(sensorActive));
  motionToggle.textContent = t(sensorActive ? 'on' : 'off');
  motionStatus.textContent = t(sensorStateKey);

  chimeToggle.setAttribute('aria-pressed', String(prefs.chime));
  chimeToggle.textContent = t(prefs.chime ? 'on' : 'off');

  let note = '';
  if (progress >= 1) note = t('stateComplete');
  else if (!running) note = t('statePaused');
  else if (Math.abs(tiltDeg) >= 72) note = t('stateHeld');
  else if (!sensorActive && Math.abs(manualTiltDeg) >= 5) note = t('stateTilt', { deg: Math.round(manualTiltDeg) });
  else if (showMotionHint && !sensorActive) note = t('motionHint');
  stateNote.textContent = note;
}

// Core user actions
function flipHourglass() {
  sandAudio.unlock();
  const wasComplete = progress >= 1;
  progress = wasComplete ? 0 : Math.max(0, Math.min(1, 1 - progress));
  running = true;
  flipFrom = Math.PI;
  flipStart = performance.now();
  flipAngle = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : Math.PI;
  resetParticles();
  syncControlUI();
  syncWakeLock();
  ensureLoop();
}

function selectPreset(min, skipToast) {
  if (!PRESETS.includes(min)) return;
  sandAudio.unlock();
  const prevMinutes = activeMinutes;
  const prevProgress = progress;
  const prevRunning = running;
  activeMinutes = min;
  prefs.minutes = min;
  savePrefs();
  progress = 0;
  running = true;
  resetParticles();
  syncControlUI();
  syncWakeLock();
  ensureLoop();
  if (!skipToast && prevProgress > 0.04 && prevProgress < 0.99) {
    undoState = { minutes: prevMinutes, progress: prevProgress, running: prevRunning };
    const msg = prevMinutes === min ? t('resetDone') : t('presetChanged', { n: min });
    showToast(msg, t('undo'), () => {
      if (!undoState) return;
      activeMinutes = undoState.minutes;
      prefs.minutes = undoState.minutes;
      progress = undoState.progress;
      running = undoState.running;
      undoState = null;
      savePrefs();
      resetParticles();
      syncControlUI();
      syncWakeLock();
      ensureLoop();
    });
  }
}

function selectSand(key) {
  if (!SAND_KEYS.includes(key)) return;
  activeSand = key;
  prefs.sand = key;
  savePrefs();
  syncControlUI();
  ensureLoop();
}

function toggleMute() {
  prefs.muted = !prefs.muted;
  savePrefs();
  if (prefs.muted) sandAudio.suspend();
  else sandAudio.unlock();
  syncControlUI();
}

function togglePause() {
  sandAudio.unlock();
  if (progress >= 1) {
    flipHourglass();
    return;
  }
  running = !running;
  if (!running) sandAudio.suspend();
  syncControlUI();
  syncWakeLock();
  ensureLoop();
}

function resetFull() {
  sandAudio.unlock();
  const prevMinutes = activeMinutes;
  const prevProgress = progress;
  const prevRunning = running;
  progress = 0;
  running = true;
  manualTiltDeg = 0;
  targetTiltDeg = 0;
  resetParticles();
  syncControlUI();
  syncWakeLock();
  if (prevProgress > 0.04 && prevProgress < 0.99) {
    undoState = { minutes: prevMinutes, progress: prevProgress, running: prevRunning };
    showToast(t('resetDone'), t('undo'), () => {
      if (!undoState) return;
      activeMinutes = undoState.minutes;
      prefs.minutes = undoState.minutes;
      progress = undoState.progress;
      running = undoState.running;
      undoState = null;
      savePrefs();
      resetParticles();
      syncControlUI();
      syncWakeLock();
      ensureLoop();
    });
  } else {
    showToast(t('resetDone'));
  }
  ensureLoop();
}

// Device orientation listeners (tilt slope + 180° flip detection with landscape axis mapping)
function getScreenAngle() {
  const raw = (screen.orientation && typeof screen.orientation.angle === 'number')
    ? screen.orientation.angle
    : (typeof window.orientation === 'number' ? window.orientation : 0);
  return ((raw % 360) + 360) % 360;
}

function onDeviceOrientation(event) {
  if (!sensorActive) return;
  const beta = event.beta;
  const gamma = event.gamma;
  if (typeof beta !== 'number' || !Number.isFinite(beta) || typeof gamma !== 'number' || !Number.isFinite(gamma)) return;

  const angle = getScreenAngle();
  let roll = gamma;
  let pitch = beta;
  if (angle === 90) {
    roll = beta;
    pitch = -gamma;
  } else if (angle === 270) {
    roll = -beta;
    pitch = gamma;
  } else if (angle === 180) {
    roll = -gamma;
    pitch = -beta;
  }

  const clamped = Math.max(-75, Math.min(75, roll));
  targetTiltDeg = Math.abs(clamped) < 4 ? 0 : clamped;

  const isUpsideDown = pitch < -48 && pitch > -135;
  const isUpright = pitch > 48 && pitch < 135;
  const now = performance.now();
  if (isUpsideDown && deviceOrientationUp) {
    if (!invertSince) invertSince = now;
    else if (now - invertSince > 450 && now - lastAutoFlipAt > 1400) {
      deviceOrientationUp = false;
      lastAutoFlipAt = now;
      invertSince = 0;
      flipHourglass();
    }
  } else if (isUpright && !deviceOrientationUp) {
    if (!invertSince) invertSince = now;
    else if (now - invertSince > 450 && now - lastAutoFlipAt > 1400) {
      deviceOrientationUp = true;
      lastAutoFlipAt = now;
      invertSince = 0;
      flipHourglass();
    }
  } else {
    invertSince = 0;
  }
}

async function enableMotionSensors(announceToast) {
  showMotionHint = false;
  clearTimeout(motionHintTimer);
  if (typeof window.DeviceOrientationEvent === 'undefined') {
    sensorActive = false;
    sensorStateKey = 'motionUnsupported';
    syncControlUI();
    if (announceToast) showToast(t('motionUnsupported'));
    return;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') {
        sensorActive = false;
        sensorStateKey = 'motionDenied';
        prefs.motionEnabled = false;
        savePrefs();
        syncControlUI();
        if (announceToast) showToast(t('motionDenied'));
        return;
      }
    } catch {
      sensorActive = false;
      sensorStateKey = 'motionDenied';
      prefs.motionEnabled = false;
      savePrefs();
      syncControlUI();
      if (announceToast) showToast(t('motionDenied'));
      return;
    }
  }
  sensorActive = true;
  sensorStateKey = 'motionOn';
  manualTiltDeg = 0;
  prefs.motionEnabled = true;
  savePrefs();
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
  syncControlUI();
  if (announceToast) showToast(t('motionOn'));
}

function disableMotionSensors(announceToast) {
  sensorActive = false;
  sensorStateKey = 'motionOff';
  prefs.motionEnabled = false;
  savePrefs();
  window.removeEventListener('deviceorientation', onDeviceOrientation);
  targetTiltDeg = manualTiltDeg;
  invertSince = 0;
  syncControlUI();
  if (announceToast) showToast(t('motionOff'));
}

// Auto-restore sensor permission gracefully on Android/desktop browsers that don't require gesture
if (prefs.motionEnabled && typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission !== 'function') {
  sensorActive = true;
  sensorStateKey = 'motionOn';
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
}

// Wire controls
flipBtn.onclick = flipHourglass;
motionBtn.onclick = () => {
  sandAudio.unlock();
  if (sensorActive) disableMotionSensors(true);
  else enableMotionSensors(true);
};
muteBtn.onclick = toggleMute;
pauseBtn.onclick = togglePause;
resetBtn.onclick = resetFull;
el('help').onclick = () => dialog.showModal();
motionToggle.onclick = () => {
  if (sensorActive) disableMotionSensors(false);
  else enableMotionSensors(false);
};
chimeToggle.onclick = () => {
  prefs.chime = !prefs.chime;
  savePrefs();
  syncControlUI();
};

for (const min of PRESETS) {
  el(PRESET_IDS[min]).onclick = () => selectPreset(min, false);
}
for (const key of SAND_KEYS) {
  el(SAND_IDS[key]).onclick = () => selectSand(key);
}

// Share preset button (R053 — placed inside ? dialog top)
shareBtn.onclick = async () => {
  const shareUrl = OFFICIAL_URL + '#min=' + activeMinutes + '&sand=' + activeSand;
  try {
    if (navigator.share) {
      await navigator.share({ title: t('appName'), url: shareUrl });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast(t('shareCopied'));
  } catch {
    showToast(shareUrl);
  }
};

// Interactive tactile drag tilt on canvas (desktop / mouse / touch)
canvas.addEventListener('pointerdown', event => {
  if (event.button && event.button !== 0) return;
  if (sensorActive) return;
  dragStartX = event.clientX;
  dragBaseTilt = manualTiltDeg;
  try { canvas.setPointerCapture(event.pointerId); } catch {}
});
canvas.addEventListener('pointermove', event => {
  if (dragStartX === null || sensorActive) return;
  const dx = event.clientX - dragStartX;
  manualTiltDeg = Math.max(-75, Math.min(75, dragBaseTilt + dx * 0.45));
  targetTiltDeg = manualTiltDeg;
  syncControlUI();
});
function endDrag() {
  if (dragStartX === null) return;
  dragStartX = null;
  manualTiltDeg = 0;
  if (!sensorActive) targetTiltDeg = 0;
  syncControlUI();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// Keyboard shortcuts
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (dialog.open) {
    if (event.key === 'Escape') dialog.close();
    return;
  }
  const key = event.key;
  if (key === '?') {
    event.preventDefault();
    dialog.showModal();
  } else if (key === ' ') {
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
    event.preventDefault();
    flipHourglass();
  } else if (key.toLowerCase() === 'p') {
    event.preventDefault();
    togglePause();
  } else if (key.toLowerCase() === 'm') {
    event.preventDefault();
    toggleMute();
  } else if (key === 'ArrowLeft') {
    if (sensorActive) return;
    event.preventDefault();
    manualTiltDeg = Math.max(-75, manualTiltDeg - 12);
    targetTiltDeg = manualTiltDeg;
    syncControlUI();
  } else if (key === 'ArrowRight') {
    if (sensorActive) return;
    event.preventDefault();
    manualTiltDeg = Math.min(75, manualTiltDeg + 12);
    targetTiltDeg = manualTiltDeg;
    syncControlUI();
  } else if (key === '0') {
    if (sensorActive) return;
    manualTiltDeg = 0;
    targetTiltDeg = 0;
    syncControlUI();
  } else if (/^[1-5]$/.test(key)) {
    selectPreset(PRESETS[Number(key) - 1], false);
  }
});

// Animation & timekeeping loop with clean lifecycle teardown
function stepFrame(now) {
  rafId = null;
  if (document.visibilityState !== 'visible') return;
  const dt = lastFrameMs ? Math.min(0.1, Math.max(0.001, (now - lastFrameMs) / 1000)) : 1 / 60;
  lastFrameMs = now;

  // Smoothly animate flip rotation back to 0
  if (flipAngle !== 0) {
    const elapsed = (now - flipStart) / FLIP_MS;
    if (elapsed >= 1) {
      flipAngle = 0;
    } else {
      // Smooth cubic ease-out
      const ease = 1 - Math.pow(1 - elapsed, 3);
      flipAngle = flipFrom * (1 - ease);
    }
  }

  // Smooth low-pass filter for tilt angle
  const goalTilt = sensorActive ? targetTiltDeg : manualTiltDeg;
  tiltDeg += (goalTilt - tiltDeg) * Math.min(1, dt * 8.5);
  if (Math.abs(tiltDeg) < 0.05 && goalTilt === 0) tiltDeg = 0;

  const flowFactor = flowRateForTilt(tiltDeg);
  if (running && progress < 1 && flowFactor > 0) {
    const prev = progress;
    progress = Math.min(1, progress + (dt * flowFactor) / (activeMinutes * 60));
    if (progress >= 1 && prev < 1) {
      running = false;
      sandAudio.suspend();
      sandAudio.playChime();
      syncControlUI();
      syncWakeLock();
    }
  }

  sandAudio.update(flowFactor);
  renderHourglass(dt, flowFactor);

  if (running && progress < 1 || flipAngle !== 0 || Math.abs(tiltDeg - goalTilt) > 0.08 || particles.some(p => p.active)) {
    rafId = requestAnimationFrame(stepFrame);
  } else {
    lastFrameMs = 0;
  }
}

function ensureLoop() {
  if (rafId === null && document.visibilityState === 'visible') {
    lastFrameMs = 0;
    rafId = requestAnimationFrame(stepFrame);
  }
}

// Handle backgrounding accurately (exact elapsed wall clock delta, pause sound & wake lock)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAtMs = Date.now();
    sandAudio.suspend();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    syncWakeLock();
  } else {
    if (hiddenAtMs !== null && running && progress < 1) {
      const awaySec = Math.max(0, (Date.now() - hiddenAtMs) / 1000);
      const flowFactor = flowRateForTilt(tiltDeg);
      if (flowFactor > 0) {
        progress = Math.min(1, progress + (awaySec * flowFactor) / (activeMinutes * 60));
        if (progress >= 1) running = false;
      }
    }
    hiddenAtMs = null;
    syncControlUI();
    syncWakeLock();
    ensureLoop();
  }
});

window.addEventListener('pagehide', () => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  sandAudio.close();
  if (wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
});

// Keep canvas sharp when orientation/viewport changes
window.addEventListener('resize', () => {
  resizeCanvas();
  renderHourglass(0.016, flowRateForTilt(tiltDeg));
  ensureLoop();
});

// Also ensure arrow/drag immediately redraws even when paused
canvas.addEventListener('pointermove', () => ensureLoop());
document.addEventListener('keydown', () => ensureLoop());

// Subtle non-intrusive hint on touch devices when motion sensor is off
if (!sensorActive && typeof window.DeviceOrientationEvent !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches) {
  showMotionHint = true;
  motionHintTimer = setTimeout(() => {
    showMotionHint = false;
    syncControlUI();
  }, 5500);
}

// Boot
translate();
resizeCanvas();
renderHourglass(0, flowRateForTilt(tiltDeg));
syncWakeLock();
ensureLoop();

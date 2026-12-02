// Seizure detection — synthetic EEG monitor (no patient data); metrics on page are from the manuscript
const CH = ["FP1-F7", "F7-T7", "T7-P7", "P7-O1", "FP1-F3", "F3-C3", "C3-P3", "P3-O1", "FP2-F4", "F4-C4", "C4-P4", "P4-O2",
  "FP2-F8", "F8-T8", "T8-P8", "P8-O2", "FZ-CZ", "CZ-PZ", "P7-T7", "T7-FT9", "FT9-FT10", "FT10-T8", "T8-P8", "P7-O1'"];
const FS = 64;               // display samples per second (decimated from 256 Hz)
const VIEW = 10;             // seconds on screen
const buf = CH.map(() => new Float32Array(FS * VIEW));
let t = 0, running = true, seizeStart = -1, seizeLen = 14, probHist = [], last = performance.now(), acc = 0;
let rs = 3; const r = () => ((rs = (rs * 16807) % 2147483647) / 2147483647 - 0.5);
const phase = CH.map((_, i) => i * 0.7);

function sample(ci, tt) {
  // background: alpha (10 Hz) + theta (6 Hz) + noise
  let v = 0.35 * Math.sin(2 * Math.PI * 10 * tt + phase[ci]) * (ci % 4 === 3 ? 1 : 0.5) + 0.25 * Math.sin(2 * Math.PI * 6 * tt + phase[ci] * 2) + r() * 0.5;
  if (seizeStart >= 0) {
    const ts = tt - seizeStart;
    if (ts > 0 && ts < seizeLen) {
      const temporal = [1, 2, 13, 14, 18, 19, 20, 21, 22].includes(ci);
      const spread = Math.min(1, Math.max(0, (ts - (temporal ? 0 : 3)) / 3));
      const ramp = Math.min(1, ts / 2) * Math.min(1, (seizeLen - ts) / 2) * spread;
      const f = 5 - ts * 0.15; // evolving rhythm
      const sw = Math.pow(Math.max(0, Math.sin(2 * Math.PI * f * tt)), 6) * 3.2 - 0.7 * Math.sin(2 * Math.PI * f * tt + 1.2);
      v += ramp * (temporal ? 1.25 : 0.8) * sw;
    }
  }
  return v;
}

function seizureFrac(endT) {
  if (seizeStart < 0) return 0;
  const a = Math.max(endT - 6, seizeStart + 1.5), b = Math.min(endT, seizeStart + seizeLen - 1);
  return Math.max(0, b - a) / 6;
}

const SHAP_SEIZ = [["T7-FT9 · line length", .24], ["FT9-FT10 · 3–8 Hz power", .19], ["F7-T7 · wavelet D4 energy", .15], ["T8-P8 · variance", .11], ["CZ-PZ · spectral entropy ↓", .08], ["FP1-F7 · Hjorth mobility", .05]];
const SHAP_NORM = [["T7-FT9 · line length", -.09], ["P3-O1 · alpha (8–12 Hz) power", -.08], ["FT9-FT10 · 3–8 Hz power", -.06], ["CZ-PZ · spectral entropy", -.05], ["F7-T7 · wavelet D4 energy", -.04], ["T8-P8 · variance", -.03]];

function drawEEG() {
  const cv = $("#eeg"), { ctx, w, h } = hidpi(cv, window.innerWidth < 700 ? 0.9 : 2.1);
  ctx.clearRect(0, 0, w, h);
  const L = 74, rowH = h / CH.length, n = FS * VIEW;
  // 6-s analysis window
  const wx = L + ((VIEW - 6) / VIEW) * (w - L);
  const p = probHist.length ? probHist[probHist.length - 1] : 0;
  ctx.fillStyle = p > 0.5 ? "rgba(239,68,68,.12)" : "rgba(99,102,241,.04)"; ctx.fillRect(wx, 0, w - wx, h);
  ctx.strokeStyle = p > 0.5 ? "#ef4444" : "rgba(99,102,241,.45)"; ctx.setLineDash([5, 4]); ctx.strokeRect(wx + .5, .5, w - wx - 1, h - 1); ctx.setLineDash([]);
  ctx.font = "9px JetBrains Mono, monospace"; ctx.textAlign = "right";
  CH.forEach((name, ci) => {
    const y0 = rowH * (ci + 0.5);
    ctx.fillStyle = MUTED; ctx.fillText(name, L - 8, y0 + 3);
    ctx.strokeStyle = ci % 2 ? "rgba(0,0,0,.75)" : "rgba(0,0,0,.55)"; ctx.lineWidth = 1; ctx.beginPath();
    const b = buf[ci];
    for (let i = 0; i < n; i++) { const x = L + (i / (n - 1)) * (w - L), y = y0 - b[i] * rowH * 0.32; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  });
  ctx.fillStyle = p > 0.5 ? "#ef4444" : "#6366f1"; ctx.textAlign = "left"; ctx.font = "600 10px JetBrains Mono, monospace";
  ctx.fillText("6-s window →", wx + 6, 12);
}

function drawProb() {
  const cv = $("#prob"), { ctx, w, h } = hidpi(cv, window.innerWidth < 700 ? 3 : 7);
  ctx.clearRect(0, 0, w, h);
  const N = 60, P = probHist.slice(-N);
  const thrY = h - 0.5 * h;
  ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, thrY); ctx.lineTo(w, thrY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = MUTED; ctx.font = "9px JetBrains Mono, monospace"; ctx.fillText("threshold 0.5", 4, thrY - 4);
  const bw = w / N;
  P.forEach((v, i) => { ctx.fillStyle = v > 0.5 ? "#ef4444" : "#a5b4fc"; const bh = v * (h - 4); ctx.fillRect(w - (P.length - i) * bw + 1, h - bh, bw - 2, bh); });
}

function updateSide() {
  const p = probHist.length ? probHist[probHist.length - 1] : 0;
  $("#pNow").textContent = "p(seizure) = " + p.toFixed(2);
  const al = $("#alarm");
  al.classList.toggle("on", p > 0.5);
  al.querySelector("span").textContent = p > 0.5 ? "SEIZURE DETECTED" : "monitoring";
  const S = p > 0.5 ? SHAP_SEIZ : SHAP_NORM;
  const scale = p > 0.5 ? Math.min(1, p + 0.1) : 1;
  hbars($("#shap"), S.map(([l, v]) => ({ label: l, value: Math.abs(v) * scale, text: (v > 0 ? "+" : "") + (v * scale).toFixed(2), hi: v > 0 })), 0.26);
  $("#shapSub").textContent = p > 0.5 ? "Positive values push this window towards “seizure”." : "Negative values push this window towards “normal”.";
}

function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (running) {
    acc += dt * FS; let k = Math.floor(acc); acc -= k;
    while (k-- > 0) {
      t += 1 / FS;
      buf.forEach((b, ci) => { b.copyWithin(0, 1); b[b.length - 1] = sample(ci, t); });
      if (Math.abs(t * 2 - Math.round(t * 2)) < 1e-6) { // every 0.5 s
        const f = seizureFrac(t);
        probHist.push(Math.max(0.01, Math.min(0.99, 0.05 + f * 1.15 + r() * 0.06)));
        if (probHist.length > 200) probHist.shift();
        updateSide();
      }
      if (seizeStart >= 0 && t > seizeStart + seizeLen + 8) seizeStart = -1;
    }
    drawEEG(); drawProb();
  }
  requestAnimationFrame(tick);
}

// prefill buffer
for (let i = 0; i < FS * VIEW; i++) { t += 1 / FS; buf.forEach((b, ci) => (b[i] = sample(ci, t))); }
updateSide();
$("#eegPlay").addEventListener("click", () => {
  running = !running; last = performance.now();
  $("#eegPlay").innerHTML = running ? '<i class="fa-solid fa-pause"></i> Pause' : '<i class="fa-solid fa-play"></i> Play';
});
$("#eegSeize").addEventListener("click", () => { if (seizeStart < 0) seizeStart = t + 0.5; });
setInterval(() => { if (running && seizeStart < 0 && document.visibilityState === "visible") seizeStart = t + 0.5; }, 32000);
setTimeout(() => { if (seizeStart < 0) seizeStart = t + 0.5; }, 4000);

$("#prep").innerHTML = [["Band-pass 0.5–50 Hz", "fa-wave-square"], ["Notch 60 Hz (power line)", "fa-bolt"], ["Z-score normalisation", "fa-arrows-up-down"], ["6-s windows, 24 channels", "fa-scissors"], ["39 features / channel → 936", "fa-list-ol"], ["Keep top 200 features", "fa-filter"]]
  .map(([t, i]) => `<div style="display:flex;gap:.7rem;align-items:center;font-size:.86rem;padding:.35rem 0;border-bottom:1px solid var(--line)"><i class="fa-solid ${i} red" style="width:18px"></i>${t}</div>`).join("");
hbars($("#aucBars"), [["Ensemble", .9794], ["XGBoost", .979], ["Random Forest", .97], ["LightGBM", .959], ["BiLSTM", .90], ["Logistic Reg.", .89]].map(([l, v], k) => ({ label: l, value: v - 0.85, text: v.toFixed(3), hi: k === 0 })), 0.15);
if (REDUCE) running = false;
requestAnimationFrame(tick);
window.addEventListener("resize", () => { drawEEG(); drawProb(); });

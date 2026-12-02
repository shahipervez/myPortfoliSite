// Bangla SER — illustrative signal + pipeline replay (metrics on page are from the paper)
const EMO = ["Natural", "Angry", "Happy", "Sad", "Surprise"];
// voice profile: f0 (Hz), loudness, pitch variability, syllables per clip
const PROF = {
  Natural: { f0: 140, amp: 0.5, vary: 0.15, syl: 7 },
  Angry: { f0: 205, amp: 0.95, vary: 0.45, syl: 9 },
  Happy: { f0: 235, amp: 0.75, vary: 0.65, syl: 9 },
  Sad: { f0: 112, amp: 0.3, vary: 0.08, syl: 5 },
  Surprise: { f0: 260, amp: 0.82, vary: 0.95, syl: 6 },
};
// illustrative per-model probabilities [CNN, CNN-LSTM, CNN-BiLSTM] over EMO
const P = {
  Natural: [[.71, .05, .09, .11, .04], [.78, .03, .07, .09, .03], [.80, .04, .06, .07, .03]],
  Angry: [[.06, .74, .12, .01, .07], [.04, .81, .09, .01, .05], [.03, .84, .08, .01, .04]],
  Happy: [[.07, .08, .55, .02, .28], [.05, .05, .66, .02, .22], [.04, .05, .71, .02, .18]],
  Sad: [[.12, .01, .02, .83, .02], [.08, .01, .02, .88, .01], [.07, .01, .01, .90, .01]],
  Surprise: [[.05, .09, .36, .01, .49], [.04, .07, .30, .01, .58], [.03, .06, .27, .01, .63]],
};
const MODELS = ["CNN", "CNN-LSTM", "CNN-BiLSTM"];
let emo = "Natural", aug = { Noise: false, "Pitch shift": false, "Time stretch": false }, anim = null;

$("#models").innerHTML = MODELS.map((m, i) => `<div class="panel" style="padding:1rem;background:var(--bg-2)"><h3 style="font-size:.92rem">${m}</h3><p class="sub" id="mtop${i}" style="margin-bottom:.5rem">–</p><div class="hbars" id="mb${i}" style="gap:.35rem"></div></div>`).join("");

function synth() {
  const p = PROF[emo], n = 1400, out = new Float32Array(n), env = new Float32Array(n), f0s = new Float32Array(n);
  const stretch = aug["Time stretch"] ? 0.8 : 1, shift = aug["Pitch shift"] ? 1.22 : 1;
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sylls = Array.from({ length: p.syl }, (_, k) => ({ c: ((k + 0.6) / (p.syl + 0.4)) * n * stretch, w: (n / p.syl) * (0.28 + r() * 0.15) * stretch, a: 0.6 + r() * 0.4 }));
  for (let i = 0; i < n; i++) {
    let e = 0; for (const sy of sylls) e += sy.a * Math.exp(-Math.pow((i - sy.c) / sy.w, 2) * 2.2);
    env[i] = Math.min(1, e) * p.amp;
    const t = i / n;
    const rise = emo === "Surprise" ? 1 + 0.5 * t : emo === "Sad" ? 1 - 0.15 * t : 1;
    f0s[i] = p.f0 * shift * rise * (1 + p.vary * 0.25 * Math.sin(t * 9 + r() * 0.3));
    out[i] = env[i] * Math.sin(i * f0s[i] * 0.0042 + Math.sin(i * 0.05)) + (aug.Noise ? (r() - 0.5) * 0.35 : (r() - 0.5) * 0.03);
  }
  return { out, env, f0s };
}

function heat(ctx, x, y, w, h, v) {
  const a = Math.max(0, Math.min(1, v));
  const S = [[255,255,255],[199,210,254],[139,92,246],[236,72,153],[249,115,22],[250,204,21]];
  const sx = a * (S.length - 1), k = Math.min(S.length - 2, Math.floor(sx)), f = sx - k;
  const c = S[k].map((v, j) => Math.round(v + (S[k + 1][j] - v) * f)); ctx.fillStyle = `rgb(${c})`;
  ctx.fillRect(x, y, w + 0.6, h + 0.6);
}

function render(progress) {
  const { out, env, f0s } = synth();
  const n = out.length, cut = Math.floor(n * progress);
  // waveform
  let c = hidpi($("#wave"), 3.2), ctx = c.ctx;
  ctx.clearRect(0, 0, c.w, c.h); ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.beginPath(); ctx.moveTo(0, c.h / 2); ctx.lineTo(c.w, c.h / 2); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < cut; i++) { const x = (i / n) * c.w, y = c.h / 2 - out[i] * c.h * 0.45; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  ctx.fillStyle = "#888"; ctx.fillRect((cut / n) * c.w, 0, 1.5, c.h);
  $("#wfMeta").textContent = `${emo.toLowerCase()} · mean f0 ≈ ${Math.round(f0s.reduce((a, b) => a + b) / n)} Hz`;
  // mel spectrogram 64 x 40
  c = hidpi($("#mel"), 3.2); ctx = c.ctx; ctx.clearRect(0, 0, c.w, c.h);
  const T = 64, B = 40, cw = c.w / T, ch = c.h / B, tc = Math.floor(T * progress);
  for (let t = 0; t < tc; t++) {
    const i = Math.floor((t / T) * n), e = env[i], f0 = f0s[i];
    for (let b = 0; b < B; b++) {
      const hz = 700 * (Math.pow(10, (b / B) * 3.2) - 1) / 9;
      let v = 0; for (let k = 1; k <= 8; k++) v += Math.exp(-Math.pow((hz - f0 * k) / (40 + k * 15), 2)) / k;
      v = v * e * 1.4 + (aug.Noise ? 0.12 : 0.02);
      heat(ctx, t * cw, c.h - (b + 1) * ch, cw, ch, v);
    }
  }
  // MFCC 64 x 13
  c = hidpi($("#mfcc"), 2); ctx = c.ctx; ctx.clearRect(0, 0, c.w, c.h);
  const M = 13, mw = c.w / T, mh = c.h / M;
  for (let t = 0; t < tc; t++) {
    const i = Math.floor((t / T) * n), e = env[i], f0 = f0s[i];
    for (let m = 0; m < M; m++) heat(ctx, t * mw, m * mh, mw, mh, 0.5 + 0.5 * Math.cos(m * f0 / 90 + t * 0.07) * e * (1 - m / 18));
  }
  // energy
  c = hidpi($("#energy"), 2); ctx = c.ctx; ctx.clearRect(0, 0, c.w, c.h);
  ctx.beginPath(); ctx.moveTo(0, c.h);
  for (let i = 0; i < cut; i += 4) ctx.lineTo((i / n) * c.w, c.h - env[i] * c.h * 0.9);
  ctx.lineTo((cut / n) * c.w, c.h); ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, c.h); g.addColorStop(0, "rgba(0,0,0,.8)"); g.addColorStop(1, "rgba(0,0,0,.05)");
  ctx.fillStyle = g; ctx.fill();
}

function showProbs(stage) {
  const ps = P[emo];
  MODELS.forEach((m, i) => {
    if (stage <= i) { $("#mtop" + i).textContent = "listening…"; hbars($("#mb" + i), EMO.map(e => ({ label: e, value: 0, text: "" })), 1); return; }
    const top = ps[i].indexOf(Math.max(...ps[i]));
    $("#mtop" + i).innerHTML = `predicts <b class="red">${EMO[top]}</b>`;
    hbars($("#mb" + i), EMO.map((e, k) => ({ label: e, value: ps[i][k], text: Math.round(ps[i][k] * 100) + "%", hi: k === top })), 1);
  });
  if (stage < 3) { hbars($("#final"), EMO.map(e => ({ label: e, value: 0, text: "" })), 1); $("#verdict").textContent = ""; return; }
  const avg = EMO.map((_, k) => (ps[0][k] + ps[1][k] + ps[2][k]) / 3), top = avg.indexOf(Math.max(...avg));
  hbars($("#final"), EMO.map((e, k) => ({ label: e, value: avg[k], text: (avg[k] * 100).toFixed(1) + "%", hi: k === top })), 1);
  const runner = [...avg].sort((a, b) => b - a)[1], rk = avg.indexOf(runner);
  $("#verdict").innerHTML = `Final: <b class="red">${EMO[top]}</b>${runner > 0.15 ? ` · runner-up ${EMO[rk]} (${(runner * 100).toFixed(0)}%), a pair the paper flags as acoustically similar` : ""}`;
}

async function run() {
  if (anim) cancelAnimationFrame(anim);
  const t0 = performance.now(), dur = REDUCE ? 1 : 1600;
  showProbs(-1);
  await new Promise(res => {
    const step = now => { const p = Math.min(1, (now - t0) / dur); render(p); if (p < 1) anim = requestAnimationFrame(step); else res(); };
    anim = requestAnimationFrame(step);
  });
  for (let s = 0; s <= 3; s++) { showProbs(s); await sleep(REDUCE ? 0 : 380); }
}

seg($("#emoSeg"), EMO, i => { emo = EMO[i]; run(); });
const augBtns = seg($("#augSeg"), Object.keys(aug), () => {}, null);
augBtns.btns.forEach(b => b.addEventListener("click", () => {
  const k = Object.keys(aug)[+b.dataset.i]; aug[k] = !aug[k]; b.classList.toggle("active", aug[k]); render(1);
}));
window.addEventListener("resize", () => render(1));

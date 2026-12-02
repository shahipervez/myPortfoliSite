// PulokFrac-Q++ showcase — all numbers from the reproducibility notebook
const MODELS = [
  // name, acc, acc_sd, f1, auc, mcc
  ["PulokFrac-Q++", 0.993413, 0.001568, 0.993264, 0.998991, 0.986833],
  ["Swin-UMamba", 0.991843, 0.002327, 0.991595, 0.999325, 0.983696],
  ["ResNet50", 0.991765, 0.003162, 0.991629, 0.999100, 0.983536],
  ["NCGNN", 0.991548, 0.003253, 0.991429, 0.997823, 0.983124],
  ["EfficientNetV2-B2", 0.991282, 0.003709, 0.991194, 0.998684, 0.982634],
  ["PulokFrac-Q", 0.985729, 0.012428, 0.985253, 0.999165, 0.971681],
  ["Swin-T", 0.984559, 0.017582, 0.984422, 0.996926, 0.969236],
  ["Mamba-UNet", 0.937752, 0.035470, 0.936292, 0.981346, 0.875542],
];
const METRICS = [["Accuracy", 1], ["F1", 3], ["ROC-AUC", 4], ["MCC", 5]];

seg($("#metricSeg"), METRICS.map(m => m[0]), i => {
  const k = METRICS[i][1];
  const rows = [...MODELS].sort((a, b) => b[k] - a[k]);
  const lo = Math.min(...rows.map(r => r[k]));
  hbars($("#board"), rows.map(r => ({
    label: r[0], hi: r[0] === "PulokFrac-Q++",
    value: r[k] - (lo - 0.01),
    text: k === 1 ? `${(r[k] * 100).toFixed(2)}% ±${(r[2] * 100).toFixed(2)}` : r[k].toFixed(4),
  })));
});

// confusion matrices (pooled OOF, from notebook figure): [[TN, FP], [FN, TP]]
const CMS = {
  "EfficientNetV2-B2": [[5063, 69], [18, 4925]],
  "PulokFrac-Q": [[5071, 61], [79, 4864]],
  "PulokFrac-Q++": [[5108, 24], [42, 4901]],
};
const cmNames = Object.keys(CMS);
seg($("#cmSeg"), cmNames, i => {
  const m = CMS[cmNames[i]], tot = m[0][0] + m[0][1];
  const al = (v, row) => 0.06 + 0.84 * (v / (m[row][0] + m[row][1]));
  const shade = (v, row) => `background:rgba(99,102,241,${al(v, row)});color:${al(v, row) > 0.45 ? '#fff' : '#111'}`;
  $("#cm").innerHTML = `
    <div></div><div class="h">predicted<br>normal</div><div class="h">predicted<br>fracture</div>
    <div class="h">true<br>normal</div><div class="c" style="${shade(m[0][0], 0)}">${fmt(m[0][0])}<small>correct</small></div><div class="c" style="${shade(m[0][1], 0)}">${fmt(m[0][1])}<small>false alarm</small></div>
    <div class="h">true<br>fracture</div><div class="c" style="${shade(m[1][0], 1)}">${fmt(m[1][0])}<small>missed</small></div><div class="c" style="${shade(m[1][1], 1)}">${fmt(m[1][1])}<small>caught</small></div>`;
  const errs = m[0][1] + m[1][0];
  $("#cmNote").innerHTML = `<b>${errs}</b> errors out of ${fmt(tot + m[1][0] + m[1][1])} X-rays · sensitivity ${(m[1][1] / (m[1][0] + m[1][1]) * 100).toFixed(2)}% · specificity ${(m[0][0] / tot * 100).toFixed(2)}%`;
}, 2);

// robustness (N = 1,887). EfficientNet + PulokFrac-Q++ blur from the results table;
// PulokFrac-Q++ brightness/contrast/noise read from the notebook's robustness figure.
const ROB = {
  Blur: [[0.982512, 0.981982, 0.932697, 0.637520], [0.985162, 0.985162, 0.985162, 0.985162]],
  Brightness: [[0.982512, 0.981452, 0.974563, 0.966614], [0.985162, 0.985692, 0.985162, 0.985162]],
  Contrast: [[0.982512, 0.981982, 0.980392, 0.976153], [0.985162, 0.985162, 0.985162, 0.984631]],
  Noise: [[0.982512, 0.520933, 0.499735, 0.486486], [0.985162, 0.985162, 0.984631, 0.984102]],
};
let corr = "Noise";
const colorFor = v => (v > 0.95 ? "#10b981" : v > 0.8 ? "#f59e0b" : "#ef4444");
function updRob() {
  const s = +$("#sev").value; $("#sevVal").textContent = s;
  [["#gA", ROB[corr][0][s]], ["#gB", ROB[corr][1][s]]].forEach(([id, v]) => {
    const g = $(id); g.querySelector("b").textContent = (v * 100).toFixed(1) + "%";
    g.querySelector("b").style.color = colorFor(v);
    const bar = g.querySelector(".meter i"); bar.style.width = v * 100 + "%"; bar.style.background = colorFor(v);
  });
  const a = ROB[corr][0][s], b = ROB[corr][1][s];
  $("#corrNote").textContent = s === 0 ? "Clean images: both models are near-perfect." :
    a < 0.6 ? `At this ${corr.toLowerCase()} level the baseline is close to a coin flip (${(a * 100).toFixed(1)}%), while PulokFrac-Q++ holds ${(b * 100).toFixed(1)}%.` :
    `Baseline ${(a * 100).toFixed(1)}% vs PulokFrac-Q++ ${(b * 100).toFixed(1)}%.`;
}
seg($("#corrSeg"), Object.keys(ROB), i => { corr = Object.keys(ROB)[i]; updRob(); }, 3);
$("#sev").addEventListener("input", updRob);
$("#sev").value = 1; updRob();

// leakage visual: 60 "X-ray groups", each with 1-6 copies
const leak = $("#leakCv");
let rnd = 7; const R = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
const groups = Array.from({ length: 64 }, () => 1 + Math.floor(Math.pow(R(), 1.6) * 6));
let mode = 0;
function drawLeak() {
  const { ctx, w, h } = hidpi(leak, 1.55);
  ctx.clearRect(0, 0, w, h);
  rnd = 99;
  const cols = 8, cw = w / cols, rh = h / 8;
  let leaks = 0;
  groups.forEach((n, gi) => {
    const cx = (gi % cols) * cw + cw / 2, cy = Math.floor(gi / cols) * rh + rh / 2;
    const groupTest = R() < 0.2;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2, rr = n > 1 ? Math.min(cw, rh) * 0.26 : 0;
      const isTest = mode === 0 ? R() < 0.2 : groupTest;
      pts.push({ x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr, t: isTest });
    }
    const mixed = pts.some(p => p.t) && pts.some(p => !p.t);
    if (mixed) {
      leaks++;
      ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(cx, cy, Math.min(cw, rh) * 0.42, 0, 7); ctx.stroke();
    } else if (n > 1) {
      ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.beginPath(); ctx.arc(cx, cy, Math.min(cw, rh) * 0.42, 0, 7); ctx.stroke();
    }
    pts.forEach(p => { ctx.fillStyle = p.t ? "#ec4899" : "#60a5fa"; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); });
  });
  const msg = mode === 0 ? `${leaks} groups leak into test` : "0 groups leak";
  ctx.font = "600 13px JetBrains Mono, monospace"; const tw = ctx.measureText(msg).width;
  ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(w - tw - 20, h - 30, tw + 14, 24);
  ctx.fillStyle = mode === 0 ? "#ec4899" : "#10b981"; ctx.textAlign = "right"; ctx.fillText(msg, w - 12, h - 13);
}
seg($("#splitSeg"), ["Naive random split", "Leakage-audited split"], i => { mode = i; drawLeak(); }, 0);
window.addEventListener("resize", drawLeak);

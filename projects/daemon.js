// DAEMON — avatar + replay of real tool flows
const CMDS = [
  { label: "📚 Paper stats", say: "How many papers are there on Bangla abusive comment detection?", tool: "paper_stats",
    args: { query: "Bangla abusive comment detection", source: "OpenAlex" },
    reply: "I found a steadily growing body of work, with most papers published after 2020. Here is the yearly trend.", vis: "chart" },
  { label: "∫ Solve maths", say: "Integrate e to the x times sine x.", tool: "solve_math", args: { expression: "integrate(exp(x)*sin(x), x)", engine: "SymPy" },
    reply: "The integral is one half e to the x, times sine x minus cosine x, plus C.", vis: "math" },
  { label: "✉️ Draft email", say: "Email Dr. Mamoon asking for a recommendation letter.", tool: "draft_email",
    args: { to: "Dr. Mamoon", subject: "Request for a recommendation letter", send: false },
    reply: "I've drafted the email. Nothing will be sent until you press SEND.", vis: "email" },
  { label: "⚖️ Decide", say: "Should I learn PyTorch or TensorFlow first?", tool: "show_decision",
    args: { question: "PyTorch or TensorFlow first?", criteria: ["research use", "jobs", "learning curve"] },
    reply: "For research-heavy work I'd start with PyTorch. Here is the trade-off card.", vis: "decision" },
  { label: "📖 Recite", say: "Recite Surah Ar-Rahman, ayah 13.", tool: "quran", args: { surah: 55, ayah: 13, reciter: "Mishary Alafasy" },
    reply: "Surah Ar-Rahman, verse thirteen.", vis: "quran" },
  { label: "⏰ বাংলায়", say: "ভোর ৫টা ১০ এ অ্যালার্ম দাও", tool: "phone_alarm", args: { time: "05:10", device: "Android via ADB" },
    reply: "অ্যালার্ম সেট করা হয়েছে, ভোর ৫টা ১০ মিনিট।", vis: "phone" },
];

// ---------- avatar ----------
const cv = $("#demon");
let state = "idle", amp = 0, targetAmp = 0, mouse = { x: 0, y: 0 }, tt = 0;
const sparks = Array.from({ length: 40 }, () => ({ x: 0, y: 0, vy: 0, life: 0 }));
cv.addEventListener("pointermove", e => { const r = cv.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width - 0.5; mouse.y = (e.clientY - r.top) / r.height - 0.5; });
function setState(s) { state = s; $("#dState").textContent = s; }

function drawDemon() {
  const { ctx, w, h } = hidpi(cv, 1.25);
  tt += 0.016;
  amp += (targetAmp - amp) * 0.35;
  if (state === "speaking") targetAmp = 0.25 + Math.abs(Math.sin(tt * 13) * Math.sin(tt * 5.3)) * 0.75; else targetAmp = 0;
  const cx = w / 2, cy = h * 0.52, s = Math.min(w, h) / 420;
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, h * 0.7);
  g.addColorStop(0, state === "speaking" ? "#2a0508" : "#170406"); g.addColorStop(1, "#050505");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // HUD rings
  ctx.strokeStyle = `rgba(255,45,63,${state === "listening" ? 0.5 + 0.3 * Math.sin(tt * 8) : 0.18})`; ctx.lineWidth = 1;
  [150, 175].forEach((R, k) => { ctx.beginPath(); ctx.arc(cx, cy, R * s, tt * (k ? -0.4 : 0.6), tt * (k ? -0.4 : 0.6) + Math.PI * 1.6); ctx.stroke(); });
  if (state === "thinking") for (let k = 0; k < 3; k++) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(cx + Math.cos(tt * 4 + k * 2.1) * 162 * s, cy + Math.sin(tt * 4 + k * 2.1) * 162 * s, 3.5, 0, 7); ctx.fill(); }
  // horns
  ctx.fillStyle = "#1a0b0d";
  [[-1], [1]].forEach(([d]) => { ctx.beginPath(); ctx.moveTo(cx + d * 55 * s, cy - 85 * s); ctx.quadraticCurveTo(cx + d * 130 * s, cy - 150 * s, cx + d * 95 * s, cy - 205 * s); ctx.quadraticCurveTo(cx + d * 105 * s, cy - 140 * s, cx + d * 30 * s, cy - 95 * s); ctx.fill(); });
  // head
  const hg = ctx.createLinearGradient(0, cy - 120 * s, 0, cy + 130 * s); hg.addColorStop(0, "#2b1013"); hg.addColorStop(1, "#120607");
  ctx.fillStyle = hg; ctx.beginPath();
  ctx.moveTo(cx, cy - 115 * s); ctx.bezierCurveTo(cx + 115 * s, cy - 110 * s, cx + 110 * s, cy + 40 * s, cx + 60 * s, cy + 95 * s);
  ctx.quadraticCurveTo(cx, cy + (135 + amp * 18) * s, cx - 60 * s, cy + 95 * s); ctx.bezierCurveTo(cx - 110 * s, cy + 40 * s, cx - 115 * s, cy - 110 * s, cx, cy - 115 * s); ctx.fill();
  ctx.strokeStyle = "rgba(255,45,63,.25)"; ctx.stroke();
  // brows
  ctx.strokeStyle = "#ff2d3f"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  [[-1], [1]].forEach(([d]) => { ctx.beginPath(); ctx.moveTo(cx + d * 70 * s, cy - 48 * s); ctx.lineTo(cx + d * 22 * s, cy - 30 * s); ctx.stroke(); });
  // eyes (fire)
  const gx = mouse.x * 10 * s, gy = mouse.y * 6 * s;
  [[-1], [1]].forEach(([d]) => {
    const ex = cx + d * 45 * s + gx, ey = cy - 12 * s + gy, flick = 1 + 0.08 * Math.sin(tt * 20 + d) + (state === "speaking" ? amp * 0.25 : 0);
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 34 * s * flick);
    eg.addColorStop(0, "#fff6d0"); eg.addColorStop(0.18, "#ffb020"); eg.addColorStop(0.45, "rgba(255,45,63,.85)"); eg.addColorStop(1, "rgba(255,45,63,0)");
    ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(ex, ey, 34 * s * flick, 20 * s * flick, d * -0.25, 0, 7); ctx.fill();
    ctx.fillStyle = "#1a0505"; ctx.beginPath(); ctx.ellipse(ex, ey, 2.5 * s, 8 * s, 0, 0, 7); ctx.fill();
  });
  // mouth
  const mo = 6 + amp * 30;
  ctx.fillStyle = "#050202"; ctx.beginPath();
  ctx.moveTo(cx - 42 * s, cy + 52 * s); ctx.quadraticCurveTo(cx, cy + (52 + mo * 1.6) * s, cx + 42 * s, cy + 52 * s); ctx.quadraticCurveTo(cx, cy + (48 + mo * 0.2) * s, cx - 42 * s, cy + 52 * s); ctx.fill();
  ctx.fillStyle = `rgba(255,120,40,${0.2 + amp * 0.6})`; ctx.beginPath(); ctx.ellipse(cx, cy + (56 + mo * 0.6) * s, 20 * s, Math.max(1, mo * 0.4) * s, 0, 0, 7); ctx.fill();
  // fangs
  ctx.fillStyle = "#e9e2d8";
  [[-1], [1]].forEach(([d]) => { ctx.beginPath(); ctx.moveTo(cx + d * 22 * s, cy + 53 * s); ctx.lineTo(cx + d * 15 * s, cy + 53 * s); ctx.lineTo(cx + d * 18.5 * s, cy + (63 + amp * 4) * s); ctx.fill(); });
  // sparks
  sparks.forEach(p => {
    if (p.life <= 0) { p.x = cx + (Math.random() - 0.5) * 240 * s; p.y = cy + 120 * s; p.vy = -0.6 - Math.random() * (1.2 + amp * 2); p.life = 1; }
    p.y += p.vy; p.x += Math.sin(tt * 3 + p.y * 0.05) * 0.4; p.life -= 0.008 + amp * 0.01;
    ctx.fillStyle = `rgba(255,${80 + Math.random() * 80},40,${p.life * 0.6})`; ctx.fillRect(p.x, p.y, 2, 2);
  });
  // audio bars
  const bars = 32;
  for (let i = 0; i < bars; i++) {
    const v = state === "speaking" ? Math.abs(Math.sin(tt * 9 + i * 0.6)) * amp : 0.04;
    ctx.fillStyle = `rgba(255,45,63,${0.35 + v})`; const bh = 4 + v * 40;
    ctx.fillRect(w / 2 - bars * 5 + i * 10, h - 12 - bh, 6, bh);
  }
  requestAnimationFrame(drawDemon);
}
requestAnimationFrame(drawDemon);

// ---------- visuals ----------
function visual(kind) {
  const V = $("#visual");
  if (kind === "chart") {
    const yrs = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], n = [2, 4, 7, 11, 15, 21, 26, 31];
    V.innerHTML = `<div class="vis-card"><div class="mono vis-t">papers per year · illustrative</div><div class="mini-bars">${n.map((v, i) => `<div><i style="height:${(v / 31) * 100}%"></i><span>${String(yrs[i]).slice(2)}</span></div>`).join("")}</div></div>`;
  } else if (kind === "math") {
    V.innerHTML = `<div class="vis-card eq">∫ e<sup>x</sup> sin x dx = ½ e<sup>x</sup> (sin x − cos x) + C<div class="mono vis-t" style="margin-top:.6rem">exact · verified by differentiation</div></div>`;
  } else if (kind === "email") {
    V.innerHTML = `<div class="vis-card"><div class="mono vis-t">to: Dr. Mamoon · subject: Request for a recommendation letter</div><p style="font-size:.86rem;color:var(--text);margin:.5rem 0">Dear Dr. Mamoon,<br>I hope you are well. I am applying for graduate programmes and would be grateful if you could write a recommendation letter for me…</p><button class="btn btn-red small" disabled><i class="fa-solid fa-lock"></i> SEND · needs your click</button></div>`;
  } else if (kind === "decision") {
    V.innerHTML = `<div class="vis-card"><div class="mono vis-t">recommendation · confidence 70%</div><b style="font-size:1.1rem">Start with PyTorch</b><div class="meter" style="height:6px;background:var(--card-2);border-radius:4px;margin:.5rem 0"><i style="display:block;height:100%;width:70%;background:${RED};border-radius:4px"></i></div><div class="grid2" style="gap:.6rem;font-size:.82rem"><div>✅ dominant in research papers<br>✅ Pythonic, easy to debug</div><div>⚠️ TF still common in some production stacks<br>⚠️ TF Lite strong on mobile</div></div></div>`;
  } else if (kind === "quran") {
    V.innerHTML = `<div class="vis-card" style="text-align:center"><div class="mono vis-t">Surah Ar-Rahman · 55:13</div><div class="arabic">فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ</div><div style="font-size:.86rem;color:var(--muted)">So which of the favours of your Lord would you deny?</div><div style="font-size:.86rem;color:var(--muted);margin-top:.2rem">অতএব তোমরা উভয়ে তোমাদের রবের কোন কোন অনুগ্রহ অস্বীকার করবে?</div></div>`;
  } else if (kind === "phone") {
    V.innerHTML = `<div class="vis-card" style="display:flex;gap:1rem;align-items:center"><i class="fa-solid fa-mobile-screen" style="font-size:2rem;color:${RED}"></i><div><b style="font-size:1.6rem;font-family:var(--mono)">05:10</b><div class="mono vis-t">alarm set on Android · via ADB</div></div></div>`;
  }
}

// ---------- flow ----------
const log = $("#dlog");
const bubble = (cls, html) => { const d = document.createElement("div"); d.className = "msg " + cls; d.innerHTML = html; log.appendChild(d); while (log.children.length > 4) log.removeChild(log.firstChild); return d; };
let busy = false;
const { btns } = seg($("#cmdSeg"), CMDS.map(c => c.label), i => go(i), null);
async function go(i) {
  if (busy) return; busy = true; btns.forEach(b => (b.disabled = true)); btns.forEach((b, k) => b.classList.toggle("active", k === i));
  const c = CMDS[i], T = REDUCE ? 0 : 1;
  $("#visual").innerHTML = ""; $("#toolName").textContent = ""; $("#toolArgs").textContent = "…";
  setState("listening");
  const u = bubble("user", "");
  for (let k = 1; k <= c.say.length; k++) { u.textContent = c.say.slice(0, k); await sleep(22 * T); }
  await sleep(300 * T);
  setState("thinking"); await sleep(900 * T);
  $("#toolName").textContent = c.tool + "()";
  $("#toolArgs").innerHTML = Object.entries(c.args).map(([k, v]) => `<span class="k">${k}</span>: <span class="v">${JSON.stringify(v)}</span>`).join("<br>");
  await sleep(700 * T);
  visual(c.vis);
  setState("speaking");
  const d = bubble("bot", "");
  for (let k = 1; k <= c.reply.length; k++) { d.textContent = c.reply.slice(0, k); await sleep(30 * T); }
  await sleep(400 * T);
  setState("idle"); busy = false; btns.forEach(b => (b.disabled = false));
}
setTimeout(() => go(1), 700);

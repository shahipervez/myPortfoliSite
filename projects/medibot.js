// MediBot AI — interactive RAG pipeline replay
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const T = reduce ? 0.15 : 1; // time scale

const STEPS = [
  ["Question", "user input"],
  ["Embed", "MiniLM → 384-d"],
  ["Retrieve", "FAISS · top-3"],
  ["Prompt", "context + rules"],
  ["Generate", "Llama 4 · T=0"],
  ["Answer", "+ source chunks"],
];

// Recorded demo conversations. Scores are illustrative cosine similarities.
const QA = [
  {
    q: "What are the common symptoms of diabetes?",
    cluster: 0,
    chunks: [
      ["Diabetes mellitus · Symptoms", "Frequent urination, excessive thirst and hunger, weight loss and fatigue are classic early signs…", 0.82],
      ["Diabetes mellitus · Type 1 vs Type 2", "Type 1 symptoms often appear suddenly; type 2 may develop slowly and go unnoticed for years…", 0.77],
      ["Diabetes mellitus · Complications", "Blurred vision, slow-healing sores and tingling in the hands or feet can also occur…", 0.71],
    ],
    a: "Common symptoms of diabetes include frequent urination, excessive thirst, increased hunger, unexplained weight loss, fatigue, blurred vision and slow-healing sores. In type 1 diabetes these symptoms often appear suddenly, while type 2 diabetes can develop gradually and may go unnoticed for a long time.",
  },
  {
    q: "How is hypertension managed?",
    cluster: 1,
    chunks: [
      ["Hypertension · Treatment", "Lifestyle changes are the first step: less salt, weight control, regular exercise, limiting alcohol…", 0.84],
      ["Hypertension · Drug therapy", "Diuretics, beta-blockers, ACE inhibitors and calcium channel blockers are commonly prescribed…", 0.79],
      ["Hypertension · Prevention", "Quitting smoking and regular blood-pressure checks help prevent complications…", 0.68],
    ],
    a: "Hypertension is usually managed first with lifestyle changes: reducing salt intake, keeping a healthy weight, exercising regularly, limiting alcohol and quitting smoking. If blood pressure stays high, doctors may prescribe medicines such as diuretics, beta-blockers, ACE inhibitors or calcium channel blockers, along with regular blood-pressure monitoring.",
  },
  {
    q: "What triggers migraine headaches?",
    cluster: 2,
    chunks: [
      ["Migraine headache · Causes", "The exact cause is not fully understood; changes in brain chemistry and blood vessels are involved…", 0.81],
      ["Migraine headache · Triggers", "Stress, certain foods, hormonal changes, lack of sleep, bright lights and strong smells…", 0.80],
      ["Migraine headache · Risk factors", "Migraines tend to run in families and are more common in women…", 0.66],
    ],
    a: "Common migraine triggers include stress, certain foods, hormonal changes, lack of sleep, bright or flickering lights and strong smells. The exact cause isn't fully understood, but changes in brain chemistry and blood vessels are involved, and migraines often run in families.",
  },
  {
    q: "Who won the 2022 FIFA World Cup?",
    oos: true,
    chunks: [
      ["Sports injuries · Overview", "Injuries common in contact sports such as football include sprains…", 0.21],
      ["Exercise · Benefits", "Regular physical activity improves cardiovascular health…", 0.17],
      ["Heat stroke · Causes", "Strenuous exercise in hot weather can lead to heat-related illness…", 0.14],
    ],
    a: "I don't know. That information is not in my medical knowledge base, so I can't answer it.",
  },
];

// ---------- vector-space plot ----------
const canvas = $("#space"), ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
const CLUSTERS = [
  { name: "Endocrine", x: 110, y: 80 }, { name: "Cardiovascular", x: 270, y: 175 },
  { name: "Neurology", x: 420, y: 75 }, { name: "Infectious", x: 120, y: 205 },
  { name: "Dermatology", x: 300, y: 55 }, { name: "Oncology", x: 445, y: 205 },
];
const points = [];
CLUSTERS.forEach((c, ci) => { for (let i = 0; i < 26; i++) points.push({ x: c.x + gauss() * 38, y: c.y + gauss() * 26, c: ci }); });
for (let i = 0; i < 30; i++) points.push({ x: 20 + rand() * (W - 40), y: 20 + rand() * (H - 40), c: -1 });

let query = null, nearest = [], pulse = 0;
const PAL = ["#8b5cf6", "#ef4444", "#3b82f6", "#10b981", "#f97316", "#ec4899"];
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.font = "10px JetBrains Mono, monospace"; ctx.textAlign = "center";
  CLUSTERS.forEach((c, k) => { ctx.fillStyle = PAL[k]; ctx.fillText(c.name, c.x, c.y - 40); });
  for (const p of points) {
    const hit = nearest.includes(p);
    ctx.fillStyle = hit ? "#111" : p.c >= 0 ? PAL[p.c] + "88" : "rgba(0,0,0,.2)";
    ctx.beginPath(); ctx.arc(p.x, p.y, hit ? 4.5 : 2.2, 0, 7); ctx.fill();
  }
  if (query) {
    for (const p of nearest) {
      ctx.strokeStyle = "rgba(139,92,246,.8)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(query.x, query.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
    }
    pulse = (pulse + 0.05) % 1;
    ctx.strokeStyle = `rgba(99,102,241,${1 - pulse})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(query.x, query.y, 7 + pulse * 18, 0, 7); ctx.stroke();
    ctx.fillStyle = "#6366f1"; ctx.beginPath(); ctx.arc(query.x, query.y, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(query.x, query.y, 2.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#111"; ctx.fillText("your question", query.x, query.y + 22);
  }
  requestAnimationFrame(draw);
}
draw();

async function flyQuery(target) {
  const start = { x: W / 2, y: H + 10 };
  const steps = Math.max(1, Math.round(28 * T));
  for (let i = 1; i <= steps; i++) {
    const t = 1 - Math.pow(1 - i / steps, 3);
    query = { x: start.x + (target.x - start.x) * t, y: start.y + (target.y - start.y) * t };
    await sleep(16);
  }
}

// ---------- UI ----------
const stepsEl = $("#steps");
STEPS.forEach(([b, s]) => { const li = document.createElement("li"); li.innerHTML = `<b>${b}</b>${s}`; stepsEl.appendChild(li); });
const lis = [...stepsEl.children];
const setStep = i => lis.forEach((li, k) => { li.classList.toggle("on", k === i); li.classList.toggle("done", k < i || i === 99); });

const vec = $("#vec");
for (let i = 0; i < 48; i++) vec.appendChild(document.createElement("i"));
const shuffleVec = () => [...vec.children].forEach(c => { c.style.opacity = (0.15 + rand() * 0.85).toFixed(2); c.style.transform = `scaleY(${(0.3 + rand() * 0.7).toFixed(2)})`; });

const body = $("#chatBody"), qBox = $("#questions");
const addMsg = (cls, html) => { const d = document.createElement("div"); d.className = "msg " + cls; d.innerHTML = html; body.appendChild(d); body.scrollTop = body.scrollHeight; return d; };
const meta = (title, m) => { $("#vizTitle").textContent = title; $("#vizMeta").textContent = m || ""; };

QA.forEach(item => {
  const b = document.createElement("button");
  b.textContent = item.q; if (item.oos) { b.classList.add("oos"); b.title = "Off-topic question: watch MediBot refuse to guess"; }
  b.addEventListener("click", () => run(item));
  qBox.appendChild(b);
});

let busy = false;
async function run(item) {
  if (busy) return; busy = true;
  qBox.querySelectorAll("button").forEach(b => (b.disabled = true));
  $("#chunks").innerHTML = ""; nearest = []; query = null; vec.classList.remove("on");

  setStep(0); meta("// user question", "");
  addMsg("user", item.q);
  await sleep(700 * T);

  setStep(1); meta("// embedding the question", "all-MiniLM-L6-v2 · 384 dims");
  vec.classList.add("on");
  for (let k = 0; k < 6; k++) { shuffleVec(); await sleep(130 * T); }

  setStep(2); meta("// semantic search in FAISS", "top-k = 3");
  const target = item.oos ? { x: W * 0.5, y: H * 0.5 + 8 } : { x: CLUSTERS[item.cluster].x + 14, y: CLUSTERS[item.cluster].y + 8 };
  await flyQuery(target);
  nearest = [...points].sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y)).slice(0, 3);
  for (const [title, text, score] of item.chunks) {
    const c = document.createElement("div");
    c.className = "chunk" + (score < 0.4 ? " weak" : "");
    c.innerHTML = `<header><b>${title}</b><span class="score">sim ${score.toFixed(2)}</span></header>${text}<div class="bar"><i></i></div>`;
    $("#chunks").appendChild(c);
    requestAnimationFrame(() => requestAnimationFrame(() => (c.querySelector(".bar i").style.width = score * 100 + "%")));
    await sleep(320 * T);
  }
  await sleep(400 * T);

  setStep(3); meta("// building the guarded prompt", item.oos ? "low similarity → no relevant context" : "3 chunks + question + rules");
  const typing = addMsg("bot", '<span class="typing"><i></i><i></i><i></i></span>');
  await sleep(800 * T);

  setStep(4); meta("// Llama 4 Maverick on Groq", "temperature 0");
  await sleep(900 * T);

  setStep(5); meta("// answer with sources", item.oos ? "refused to guess" : "grounded ✓");
  typing.innerHTML = ""; if (item.oos) typing.classList.add("refuse");
  const words = item.a.split(" ");
  for (let i = 0; i < words.length; i++) {
    typing.textContent = words.slice(0, i + 1).join(" ");
    body.scrollTop = body.scrollHeight;
    await sleep(reduce ? 0 : 28);
  }
  if (!item.oos) {
    const src = document.createElement("div"); src.className = "src";
    src.innerHTML = item.chunks.map(c => `<span>📖 ${c[0]}</span>`).join("");
    typing.appendChild(src);
  }
  body.scrollTop = body.scrollHeight;
  setStep(99);
  qBox.querySelectorAll("button").forEach(b => (b.disabled = false));
  busy = false;
}

setStep(-1); shuffleVec(); meta("// vector space", "6 topic clusters · each dot = one text chunk");
document.getElementById("year").textContent = new Date().getFullYear();

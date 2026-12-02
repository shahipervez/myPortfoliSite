// Meme Decoder — pipeline replay with stand-in memes (illustrative probabilities)
const CLASSES = ["Religious", "Gender-based", "Neutral", "Political"];
const SAMPLES = [
  { name: "Monday mood", icon: "fa-mug-hot", bg: "linear-gradient(135deg,#7c2d12,#1c1917)", cap: "Monday সকাল = আমি 😴",
    toks: ["monday", "সক", "##াল", "=", "আমি", "[UNK]"], p: [.03, .04, .88, .05] },
  { name: "Election call", icon: "fa-check-to-slot", bg: "linear-gradient(135deg,#065f46,#022c22)", cap: "ভোট দিন, দেশ গড়ুন!",
    toks: ["ভোট", "দিন", ",", "দেশ", "গড়", "##ুন", "!"], p: [.02, .03, .11, .84] },
  { name: "Eid greeting", icon: "fa-moon", bg: "linear-gradient(135deg,#312e81,#0f0a2e)", cap: "ঈদ মোবারক সবাইকে 🌙",
    toks: ["ঈদ", "মোবা", "##রক", "সবাই", "##কে", "[UNK]"], p: [.86, .02, .09, .03] },
  { name: "Girls' education", icon: "fa-person-dress", bg: "linear-gradient(135deg,#9d174d,#3b0a1e)", cap: "নারী শিক্ষা = জাতির শক্তি",
    toks: ["নারী", "শিক্ষা", "=", "জাতি", "##র", "শক্তি"], p: [.03, .79, .07, .11] },
];
const STEPS = [["Image in", "raw meme"], ["OCR", "read caption"], ["BERT", "text → 768-d"], ["ResNet-152", "image → 2048-d"], ["Fuse", "2816 → 512"], ["Predict", "4-way softmax"]];
const stepsEl = $("#msteps");
stepsEl.innerHTML = STEPS.map(([b, s]) => `<li><b>${b}</b>${s}</li>`).join("");
const lis = [...stepsEl.children];
const setStep = i => lis.forEach((li, k) => { li.classList.toggle("on", k === i); li.classList.toggle("done", k < i || i === 99); });
const mkVec = el => { el.innerHTML = Array.from({ length: 48 }, () => "<i></i>").join(""); };
mkVec($("#vImg")); mkVec($("#vTxt"));
const fillVec = (el, seed) => { let s = seed; [...el.children].forEach(c => { s = (s * 16807) % 2147483647; c.style.opacity = (0.15 + (s / 2147483647) * 0.85).toFixed(2); }); el.classList.add("on"); };

let busy = false;
const { btns } = seg($("#memeSeg"), SAMPLES.map(s => s.name), i => run(i), null);
async function run(i) {
  if (busy) return; busy = true; btns.forEach(b => (b.disabled = true));
  btns.forEach((b, k) => b.classList.toggle("active", k === i));
  const m = SAMPLES[i], T = REDUCE ? 0 : 1;
  $("#memeArt").style.background = m.bg; $("#memeArt").innerHTML = `<i class="fa-solid ${m.icon}"></i>`;
  $("#memeCap").textContent = m.cap;
  $("#ocr").textContent = "–"; $("#toks").innerHTML = ""; $("#ocrMeta").textContent = "";
  $("#vImg").classList.remove("on"); $("#vTxt").classList.remove("on");
  hbars($("#mprob"), CLASSES.map(c => ({ label: c, value: 0, text: "" })), 1);
  setStep(0); await sleep(500 * T);
  setStep(1); $("#scan").classList.add("go"); await sleep(1100 * T); $("#scan").classList.remove("go");
  for (let k = 1; k <= m.cap.length; k++) { $("#ocr").textContent = m.cap.slice(0, k); await sleep(28 * T); }
  $("#ocrMeta").textContent = "Bangla + English · code-mixed";
  setStep(2);
  for (const t of m.toks) { const s = document.createElement("span"); s.textContent = t; $("#toks").appendChild(s); await sleep(110 * T); }
  fillVec($("#vTxt"), i * 31 + 7); await sleep(300 * T);
  setStep(3); fillVec($("#vImg"), i * 17 + 3); await sleep(600 * T);
  setStep(4); await sleep(600 * T);
  setStep(5);
  const top = m.p.indexOf(Math.max(...m.p));
  hbars($("#mprob"), CLASSES.map((c, k) => ({ label: c, value: m.p[k], text: Math.round(m.p[k] * 100) + "%", hi: k === top })), 1);
  setStep(99); busy = false; btns.forEach(b => (b.disabled = false));
}
// "why multimodal" (published per-class F1)
hbars($("#whyBars"), [["Neutral", .93], ["Religious", .89], ["Political", .85], ["Gender-based", .81]].map(([l, v], k) => ({ label: l + " F1", value: v, text: v.toFixed(2), hi: k < 1 })), 1);
run(1);

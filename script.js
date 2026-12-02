// ===== Shahi Pervez Pulok — portfolio interactions =====
const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- nav: scrolled state, burger, active link
const nav = $("#nav"), burger = $("#burger"), links = $("#navLinks");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 30);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
burger.addEventListener("click", () => { burger.classList.toggle("open"); links.classList.toggle("open"); });
$$("#navLinks a").forEach(a => a.addEventListener("click", () => { burger.classList.remove("open"); links.classList.remove("open"); }));

const sections = $$("section[id]");
const spy = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    $$("#navLinks a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
sections.forEach(s => spy.observe(s));

// ---- typing roles
const roles = ["AI Engineer", "Deep Learning Engineer", "Data Scientist", "NLP Researcher", "Software Engineer @ WOLT"];
const typed = $("#typed");
if (reduceMotion) { typed.textContent = roles[0]; }
else {
  let r = 0, i = 0, del = false;
  (function tick() {
    const word = roles[r];
    typed.textContent = word.slice(0, i);
    if (!del && i < word.length) i++;
    else if (!del) { del = true; return setTimeout(tick, 1600); }
    else if (i > 0) i--;
    else { del = false; r = (r + 1) % roles.length; }
    setTimeout(tick, del ? 40 : 85);
  })();
}

// ---- reveal on scroll + counters
const counters = el => {
  const end = +el.dataset.count, suffix = el.dataset.suffix || "";
  if (reduceMotion) { el.textContent = end + suffix; return; }
  let start = null;
  const step = t => {
    start ??= t;
    const p = Math.min((t - start) / 1400, 1);
    el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    $$("[data-count]", e.target).forEach(counters);
    io.unobserve(e.target);
  });
}, { threshold: 0.12 });
$$(".reveal").forEach((el, k) => { el.style.transitionDelay = (k % 4) * 70 + "ms"; io.observe(el); });

// ---- mouse spotlight on cards
$$(".skill-card, .project").forEach(card => {
  card.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - r.left + "px");
    card.style.setProperty("--my", e.clientY - r.top + "px");
  });
});

// ---- project filter
$$("#filters button").forEach(btn => btn.addEventListener("click", () => {
  $$("#filters button").forEach(b => b.classList.toggle("active", b === btn));
  const f = btn.dataset.f;
  $$("#projectGrid .project").forEach(p => p.classList.toggle("hide", f !== "all" && !p.dataset.cat.split(" ").includes(f)));
}));

// ---- certificate lightbox
const lb = $("#lightbox"), lbImg = $("img", lb);
$$(".cert, .honor").forEach(c => c.addEventListener("click", () => {
  lbImg.src = c.dataset.img; lbImg.alt = $("img", c).alt; lb.classList.add("open"); lb.setAttribute("aria-hidden", "false");
}));
const closeLb = () => { lb.classList.remove("open"); lb.setAttribute("aria-hidden", "true"); };
lb.addEventListener("click", e => { if (e.target !== lbImg) closeLb(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLb(); });

// ---- contact form -> opens mail client
$("#contactForm").addEventListener("submit", e => {
  e.preventDefault();
  const d = new FormData(e.target);
  const subject = encodeURIComponent(`Portfolio message from ${d.get("name")}`);
  const body = encodeURIComponent(`${d.get("message")}\n\n— ${d.get("name")} (${d.get("email")})`);
  window.location.href = `mailto:shahipervezpulok@gmail.com?subject=${subject}&body=${body}`;
});

$("#year").textContent = new Date().getFullYear();

// ---- hero neural-network canvas
(() => {
  const canvas = $("#neural");
  if (!canvas || reduceMotion) return;
  const ctx = canvas.getContext("2d");
  let w, h, nodes, mouse = { x: -999, y: -999 };
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  const init = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * DPR; canvas.height = h * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const count = Math.min(90, Math.floor((w * h) / 16000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
      r: Math.random() * 1.8 + .8,
    }));
  };
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 130) {
          ctx.strokeStyle = `rgba(99,102,241,${(1 - d / 130) * .3})`;
          ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      const n = nodes[i], dm = Math.hypot(n.x - mouse.x, n.y - mouse.y);
      if (dm < 180) {
        ctx.strokeStyle = `rgba(236,72,153,${(1 - dm / 180) * .35})`;
        ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      ctx.fillStyle = dm < 180 ? "#ec4899" : ["#6366f1", "#8b5cf6", "#06b6d4", "#10b981", "#f97316"][i % 5] + "aa";
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  const hero = $(".hero");
  hero.addEventListener("pointermove", e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
  window.addEventListener("resize", init);
  init(); draw();
})();

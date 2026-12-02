// Shared helpers for project showcase pages
const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const RED = "#111111", RED2 = "#000000", GREY = "#c9c9c9", MUTED = "#555555";

// Horizontal bar chart. items: [{label, value, text, hi}]
function hbars(el, items, max) {
  max = max ?? Math.max(...items.map(d => d.value), 1e-9);
  if (el.children.length !== items.length) {
    el.innerHTML = items.map(() => `<div class="hbar"><span class="lab"></span><div class="trk"><i></i></div><span class="val"></span></div>`).join("");
  }
  items.forEach((d, i) => {
    const row = el.children[i];
    row.classList.toggle("hi", !!d.hi);
    row.querySelector(".lab").textContent = d.label;
    row.querySelector(".lab").title = d.label;
    row.querySelector(".val").textContent = d.text ?? d.value;
    requestAnimationFrame(() => (row.querySelector("i").style.width = Math.max(0, (d.value / max) * 100) + "%"));
  });
}

// Segmented buttons. Returns setter.
function seg(el, options, onPick, initial = 0) {
  el.innerHTML = options.map((o, i) => `<button data-i="${i}">${o}</button>`).join("");
  const btns = $$("button", el);
  const set = i => { btns.forEach((b, k) => b.classList.toggle("active", k === i)); onPick(i); };
  btns.forEach((b, i) => b.addEventListener("click", () => set(i)));
  if (initial !== null) set(initial);
  return { set, btns };
}

// HiDPI canvas setup. Returns ctx sized to CSS width x given aspect.
function hidpi(canvas, aspect) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || canvas.parentElement.clientWidth;
  const h = Math.round(w / aspect);
  canvas.style.height = h + "px";
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

const fmt = n => n.toLocaleString("en-US");
document.addEventListener("DOMContentLoaded", () => { const y = $("#year"); if (y) y.textContent = new Date().getFullYear(); });

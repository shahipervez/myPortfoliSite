// Crime explorer — real unit-wise statistics; forecasts precomputed (Holt-Winters)
(async () => {
  const D = await (await fetch("data/crime.json")).json();
  const unitSel = $("#unit"), typeSel = $("#ctype");
  unitSel.innerHTML = D.units.map(u => `<option>${u}</option>`).join("");
  typeSel.innerHTML = D.types.map(t => `<option>${t === "Total" ? "All crimes (total)" : t}</option>`).join("");
  const ts = $("#ts");
  let hover = -1, geom = null;

  function draw() {
    const u = unitSel.value, t = D.types[typeSel.selectedIndex];
    const s = D.data[u][t], y = s.y, f = s.f, lo = s.lo, hi = s.hi;
    const nH = y.length, nT = nH + f.length;
    const { ctx, w, h } = hidpi(ts, window.innerWidth < 700 ? 1.5 : 2.9);
    const P = { l: 46, r: 14, t: 14, b: 30 };
    const maxV = Math.max(...y, ...hi) * 1.08 || 1;
    const X = i => P.l + (i / (nT - 1)) * (w - P.l - P.r);
    const Y = v => h - P.b - (v / maxV) * (h - P.t - P.b);
    geom = { X, nT, nH, P, w };
    ctx.clearRect(0, 0, w, h);
    // grid
    ctx.font = "10px JetBrains Mono, monospace"; ctx.fillStyle = MUTED; ctx.textAlign = "right";
    for (let k = 0; k <= 4; k++) {
      const v = (maxV / 4) * k, yy = Y(v);
      ctx.strokeStyle = "rgba(0,0,0,.06)"; ctx.beginPath(); ctx.moveTo(P.l, yy); ctx.lineTo(w - P.r, yy); ctx.stroke();
      ctx.fillText(v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v), P.l - 6, yy + 3);
    }
    ctx.textAlign = "center";
    const labs = [...D.labels, ...D.future];
    for (let i = 0; i < nT; i += 6) ctx.fillText(labs[i].replace(" 20", " '"), X(i), h - 10);
    // forecast region
    ctx.fillStyle = "rgba(99,102,241,.05)"; ctx.fillRect(X(nH - 1), P.t, X(nT - 1) - X(nH - 1), h - P.t - P.b);
    // band
    ctx.fillStyle = "rgba(139,92,246,.2)"; ctx.beginPath();
    ctx.moveTo(X(nH - 1), Y(y[nH - 1]));
    hi.forEach((v, k) => ctx.lineTo(X(nH + k), Y(v)));
    for (let k = lo.length - 1; k >= 0; k--) ctx.lineTo(X(nH + k), Y(lo[k]));
    ctx.closePath(); ctx.fill();
    // history
    ctx.strokeStyle = "#8f8f8f"; ctx.lineWidth = 1.8; ctx.beginPath();
    y.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)))); ctx.stroke();
    // forecast
    ctx.strokeStyle = RED; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]); ctx.beginPath();
    ctx.moveTo(X(nH - 1), Y(y[nH - 1])); f.forEach((v, k) => ctx.lineTo(X(nH + k), Y(v))); ctx.stroke(); ctx.setLineDash([]);
    // hover
    if (hover >= 0) {
      const isF = hover >= nH, v = isF ? f[hover - nH] : y[hover];
      ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.moveTo(X(hover), P.t); ctx.lineTo(X(hover), h - P.b); ctx.stroke();
      ctx.fillStyle = isF ? RED : "#8f8f8f"; ctx.beginPath(); ctx.arc(X(hover), Y(v), 4.5, 0, 7); ctx.fill();
      const txt = `${labs[hover]} · ${isF ? "forecast " : ""}${Math.round(v).toLocaleString()}`;
      ctx.font = "600 12px JetBrains Mono, monospace"; const tw = ctx.measureText(txt).width + 16;
      const bx = Math.min(Math.max(X(hover) - tw / 2, P.l), w - P.r - tw);
      ctx.fillStyle = "rgba(255,255,255,.97)"; ctx.fillRect(bx, P.t + 2, tw, 24);
      ctx.strokeStyle = "#d0d0d0"; ctx.strokeRect(bx, P.t + 2, tw, 24); ctx.fillStyle = "#111"; ctx.textAlign = "left"; ctx.fillText(txt, bx + 8, P.t + 18);
    }
    // KPIs
    const sum = a => a.reduce((p, c) => p + c, 0);
    const last12 = sum(y.slice(-12)), prev12 = sum(y.slice(-24, -12)), next12 = sum(f);
    const ch = prev12 ? ((last12 - prev12) / prev12) * 100 : 0;
    const pk = y.indexOf(Math.max(...y));
    $("#ckpis").innerHTML = `
      <div class="kpi"><small>Last 12 months</small><b>${fmt(last12)}</b></div>
      <div class="kpi ${ch > 0 ? "red" : ""}"><small>vs previous 12</small><b>${ch > 0 ? "+" : ""}${ch.toFixed(1)}%</b></div>
      <div class="kpi red"><small>Forecast next 12</small><b>${fmt(Math.round(next12))}</b></div>
      <div class="kpi"><small>Peak month</small><b style="font-size:1.15rem">${D.labels[pk]}</b></div>`;
  }
  unitSel.addEventListener("change", draw); typeSel.addEventListener("change", draw);
  typeSel.selectedIndex = D.types.indexOf("Murder");
  ts.addEventListener("pointermove", e => {
    if (!geom) return; const r = ts.getBoundingClientRect(), x = e.clientX - r.left;
    const i = Math.round(((x - geom.P.l) / (geom.w - geom.P.l - geom.P.r)) * (geom.nT - 1));
    hover = Math.max(0, Math.min(geom.nT - 1, i)); draw();
  });
  ts.addEventListener("pointerleave", () => { hover = -1; draw(); });
  window.addEventListener("resize", () => { draw(); drawYearly(); drawMap(); });
  draw();

  // ranking
  hbars($("#rank"), D.rank.slice(0, 10).map(([u, v], i) => ({ label: u, value: v, text: fmt(v), hi: i === 0 })));

  // yearly
  const YT = ["Total Cases", "Murder", "Woman & Child Repression", "Narcotics", "Theft", "Robbery", "Kidnapping"];
  let yType = "Murder";
  function drawYearly() {
    const cv = $("#yearly"), { ctx, w, h } = hidpi(cv, window.innerWidth < 700 ? 1.6 : 3.6);
    const v = D.yearly[yType], mx = Math.max(...v) * 1.15, P = { l: 10, r: 10, t: 22, b: 26 };
    const bw = (w - P.l - P.r) / v.length;
    ctx.clearRect(0, 0, w, h); ctx.font = "11px JetBrains Mono, monospace"; ctx.textAlign = "center";
    const peak = v.indexOf(Math.max(...v));
    v.forEach((val, i) => {
      const bh = (val / mx) * (h - P.t - P.b), x = P.l + i * bw + bw * 0.18, yy = h - P.b - bh;
      const g = ctx.createLinearGradient(0, yy, 0, h - P.b);
      g.addColorStop(0, i === peak ? RED : "#bdbdbd"); g.addColorStop(1, i === peak ? RED2 : "#e4e4e4");
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, yy, bw * 0.64, bh, 6) : ctx.rect(x, yy, bw * 0.64, bh); ctx.fill();
      ctx.fillStyle = i === peak ? RED : "#111111"; ctx.fillText(val >= 10000 ? (val / 1000).toFixed(0) + "k" : fmt(val), x + bw * 0.32, yy - 6);
      ctx.fillStyle = MUTED; ctx.fillText(D.years[i], x + bw * 0.32, h - 8);
    });
  }
  seg($("#ySeg"), YT.map(t => (t === "Total Cases" ? "All crimes" : t)), i => { yType = YT[i]; drawYearly(); }, 1);

  // ACLED grid map
  const A = D.acled, years = A.years; let yi = years.length - 1, playing = null;
  const yr = $("#yr"); yr.max = years.length - 1; yr.value = yi;
  const LAT = [20.6, 26.7], LON = [88.0, 92.7];
  const cum = {}; // cumulative counts up to year per cell
  function drawMap() {
    const cv = $("#map"), { ctx, w, h } = hidpi(cv, 0.95);
    ctx.clearRect(0, 0, w, h);
    const Y = years[yi]; $("#yrLab").textContent = Y;
    const cells = new Map();
    let ev = 0;
    for (const [yy, la, lo, n] of A.cells) if (yy <= Y) { const k = la + "," + lo; cells.set(k, (cells.get(k) || 0) + n); if (yy === Y) ev += n; }
    const sx = lo => ((lo * 0.1 - LON[0]) / (LON[1] - LON[0])) * w, sy = la => h - ((la * 0.1 - LAT[0]) / (LAT[1] - LAT[0])) * h;
    const cs = Math.max(3, (w / ((LON[1] - LON[0]) * 10)) * 0.9);
    for (const [k, n] of cells) {
      const [la, lo] = k.split(",").map(Number);
      const a = Math.min(0.55, 0.08 + Math.log1p(n) / 9);
      ctx.fillStyle = `rgba(139,92,246,${a})`; ctx.fillRect(sx(lo) - cs / 2, sy(la) - cs / 2, cs, cs);
    }
    for (const [yy, la, lo, n] of A.cells) if (yy === Y) {
      ctx.strokeStyle = "#ec4899"; ctx.lineWidth = 1.6; ctx.strokeRect(sx(lo) - cs / 2, sy(la) - cs / 2, cs, cs);
    }
    ctx.fillStyle = MUTED; ctx.font = "10px JetBrains Mono, monospace"; ctx.textAlign = "left";
    ctx.fillText("Dhaka ●", sx(903.9) + 4, sy(237.8) + 3);
    $("#mapNote").textContent = `${fmt(A.byYear[Y] || 0)} events in ${Y} (outlined) · shading = all events 2001–${Y} · ${fmt(A.events)} events total`;
  }
  yr.addEventListener("input", () => { yi = +yr.value; drawMap(); });
  $("#play").addEventListener("click", () => {
    if (playing) { clearInterval(playing); playing = null; $("#play").innerHTML = '<i class="fa-solid fa-play"></i> Play'; return; }
    $("#play").innerHTML = '<i class="fa-solid fa-pause"></i> Pause'; yi = 0;
    playing = setInterval(() => { yr.value = yi; drawMap(); yi++; if (yi >= years.length) { clearInterval(playing); playing = null; $("#play").innerHTML = '<i class="fa-solid fa-play"></i> Play'; yi = years.length - 1; } }, 650);
  });
  drawMap();
})();

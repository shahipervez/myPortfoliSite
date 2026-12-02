// Bank churn dashboard — real data extracted from the Power BI model (10,000 customers)
(async () => {
  const D = await (await fetch("data/churn.json")).json();
  const F = D.fields, W = D.w, N = D.rows.length / W;
  // decode rows into typed columns
  const col = {}; F.forEach((f, j) => (col[f] = new Uint8Array(N)));
  const churn = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < F.length; j++) col[F[j]][i] = D.rows.charCodeAt(i * W + j) - 48;
    churn[i] = D.rows.charCodeAt(i * W + F.length) - 48;
  }
  const NICE = { country: "Country", gender: "Gender", age: "Age group", credit: "Credit score", balance: "Account balance",
                 products: "Products held", card: "Credit card", active: "Activity" };
  const FILTERS = ["country", "gender", "active", "card", "products"];
  const CHARTS = ["country", "age", "products", "active", "gender", "credit", "balance", "card"];
  const sel = {}; FILTERS.forEach(f => (sel[f] = -1));

  $("#filters").innerHTML = FILTERS.map(f => `<label>${NICE[f]}<select class="sel" data-f="${f}"><option value="-1">All</option>${D.cats[f].map((c, i) => `<option value="${i}">${c}</option>`).join("")}</select></label>`).join("") +
    `<label>&nbsp;<button class="btn btn-ghost small" id="reset"><i class="fa-solid fa-rotate-left"></i> Reset</button></label>`;
  $$("#filters select").forEach(s => s.addEventListener("change", () => { sel[s.dataset.f] = +s.value; render(); }));
  $("#reset").addEventListener("click", () => { FILTERS.forEach(f => (sel[f] = -1)); $$("#filters select").forEach(s => (s.value = "-1")); render(); });

  $("#charts").innerHTML = CHARTS.map(c => `<div class="panel"><h3><i class="fa-solid fa-chart-simple"></i> Churn by ${NICE[c].toLowerCase()}</h3><p class="sub" id="s-${c}"></p><div class="hbars" id="c-${c}"></div></div>`).join("");

  function render() {
    const keep = new Uint8Array(N); let n = 0, ch = 0;
    for (let i = 0; i < N; i++) {
      let ok = 1;
      for (const f of FILTERS) if (sel[f] >= 0 && col[f][i] !== sel[f]) { ok = 0; break; }
      keep[i] = ok; if (ok) { n++; ch += churn[i]; }
    }
    const rate = n ? ch / n : 0;
    $("#kpis").innerHTML = `
      <div class="kpi"><small>Customers</small><b>${fmt(n)}</b></div>
      <div class="kpi red"><small>Churned</small><b>${fmt(ch)}</b></div>
      <div class="kpi red"><small>Churn rate</small><b>${(rate * 100).toFixed(1)}%</b></div>
      <div class="kpi"><small>Retained</small><b>${fmt(n - ch)}</b></div>`;
    for (const c of CHARTS) {
      const cats = D.cats[c], tot = new Array(cats.length).fill(0), chn = new Array(cats.length).fill(0);
      for (let i = 0; i < N; i++) if (keep[i]) { tot[col[c][i]]++; chn[col[c][i]] += churn[i]; }
      const rates = tot.map((t, k) => (t >= 20 ? chn[k] / t : 0));
      const maxK = rates.indexOf(Math.max(...rates));
      hbars($("#c-" + c), cats.map((lab, k) => ({
        label: `${lab} (${fmt(tot[k])})`, value: rates[k], hi: k === maxK && rates[k] > 0,
        text: tot[k] >= 20 ? (rates[k] * 100).toFixed(1) + "%" : tot[k] ? "n<20" : "–",
      })), 1);
      $("#s-" + c).textContent = tot[maxK] ? `Highest: ${cats[maxK]} at ${(rates[maxK] * 100).toFixed(1)}%` : "No customers in this filter";
    }
  }
  render();
})();

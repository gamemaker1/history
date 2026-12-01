/* Recipients of payments: for three conjunctures, the recipients named most often in the payment claims. */
const PAYMENT_PANELS = [
  ["princely_pastures", "Raja's Pastures", "To 1948"],
  ["forest_department", "Forest Department", "From 1948"],
  ["trade_and_credit", "Trade and Credit", "In all years, most in 1961"],
];

VISUALS["s-surplus"] = {
  enter() {
    $("#surplus-grid").innerHTML = PAYMENT_PANELS.map(([key, title, when]) => {
      const d = D.surplus[key];
      if (!d) return "";
      const max = Math.max(...d.receivers.map(r => r.n));
      const bars = d.receivers.slice(0, 4).map(r => `<div class="bar"><div class="l"><span>${r.label}</span><span>${r.n}</span></div><div class="b" style="width:${r.n / max * 100}%"></div></div>`).join("");
      return `<div class="sm"><h4>${title}</h4><div class="sub">${when}. Payment claims by recipient.</div>${bars}</div>`;
    }).join("");
  },
};

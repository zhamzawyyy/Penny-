// Penny trading engine: pure functions, virtual money only. Used by the UI and by test_engine.js
(function (E) {
  const FEE_RATE = 0.001, MIN_FEE = 0.5, r2 = x => Math.round(x * 100) / 100;
  E.FEE_RATE = FEE_RATE; E.MIN_FEE = MIN_FEE;
  E.fee = n => r2(Math.max(MIN_FEE, n * FEE_RATE));
  E.newAccount = (cash = 100000) => ({ cash, start: cash, pos: {}, orders: [], realized: 0, seq: 0 });
  const open = (a, f) => a.orders.filter(o => o.status === "open" && f(o));
  E.reservedCash = a => open(a, o => o.side === "buy").reduce((s, o) => s + o.qty * o.limit + E.fee(o.qty * o.limit), 0);
  E.reservedQty = (a, s) => open(a, o => o.side === "sell" && o.sym === s).reduce((t, o) => t + o.qty, 0);
  E.available = a => r2(a.cash - E.reservedCash(a));
  E.validate = (a, o, price) => {
    if (!(o.qty > 0) || !isFinite(o.qty)) return "Quantity must be greater than 0";
    if (!(price > 0)) return "Price unavailable";
    if (o.type === "limit" && !(o.limit > 0)) return "Enter a valid limit price";
    if (o.side === "buy") {
      const ref = o.type === "limit" ? o.limit : price;
      if (o.qty * ref + E.fee(o.qty * ref) > E.available(a) + 1e-9) return "Insufficient balance";
    } else {
      const h = a.pos[o.sym];
      if (!h || o.qty > h.q - E.reservedQty(a, o.sym) + 1e-9) return "Insufficient holdings";
    }
    return null;
  };
  const fill = (a, o, price) => {
    const n = o.qty * price, f = E.fee(n);
    if (o.side === "buy") {
      a.cash = r2(a.cash - n - f);
      const h = a.pos[o.sym] || { q: 0, avg: 0 };
      h.avg = (h.avg * h.q + n + f) / (h.q + o.qty); h.q += o.qty; a.pos[o.sym] = h; o.realized = 0;
    } else {
      const h = a.pos[o.sym];
      o.realized = r2(n - f - h.avg * o.qty); a.realized = r2(a.realized + o.realized);
      a.cash = r2(a.cash + n - f); h.q -= o.qty; if (h.q < 1e-9) delete a.pos[o.sym];
    }
    Object.assign(o, { status: "filled", price, fee: f, filledAt: Date.now() });
  };
  E.place = (a, o, price) => {
    const error = E.validate(a, o, price);
    if (error) return { ok: false, error };
    const ord = { id: ++a.seq, ts: Date.now(), sym: o.sym, side: o.side, type: o.type, qty: o.qty, limit: o.limit || null };
    a.orders.unshift(ord);
    const hit = o.type === "market" || (o.side === "buy" ? price <= o.limit : price >= o.limit);
    if (hit) fill(a, ord, price); else ord.status = "open";
    return { ok: true, order: ord };
  };
  E.match = (a, P) => { let n = 0; a.orders.filter(o => o.status === "open").forEach(o => { const p = P[o.sym]; if (p && (o.side === "buy" ? p <= o.limit : p >= o.limit)) { fill(a, o, p); n++; } }); return n; };
  E.cancel = (a, id) => { const o = a.orders.find(x => x.id === id && x.status === "open"); if (!o) return false; o.status = "cancelled"; return true; };
  E.stats = (a, P) => {
    let value = 0, cost = 0;
    Object.keys(a.pos).forEach(s => { const h = a.pos[s]; value += h.q * P[s]; cost += h.q * h.avg; });
    return { value, cost, unrealized: value - cost, realized: a.realized, cash: a.cash, total: a.cash + value, ret: (a.cash + value) / a.start - 1 };
  };
})(typeof module !== "undefined" ? module.exports : (window.Engine = {}));

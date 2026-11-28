const assert = require("assert"), E = require("./engine.js"), near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m}: ${a} vs ${b}`);
let a = E.newAccount(10000);
assert.strictEqual(E.place(a, { sym: "X", side: "buy", type: "market", qty: 0 }, 100).ok, false);                 // qty must be > 0
assert.strictEqual(E.place(a, { sym: "X", side: "buy", type: "market", qty: -1 }, 100).error, "Quantity must be greater than 0");
assert.strictEqual(E.place(a, { sym: "X", side: "buy", type: "market", qty: 1000 }, 100).error, "Insufficient balance");
assert.strictEqual(E.place(a, { sym: "X", side: "sell", type: "market", qty: 1 }, 100).error, "Insufficient holdings");
assert.strictEqual(E.place(a, { sym: "X", side: "buy", type: "limit", qty: 1 }, 100).error, "Enter a valid limit price");
near(E.fee(100), 0.5, "min fee"); near(E.fee(10000), 10, "fee rate");
assert.ok(E.place(a, { sym: "X", side: "buy", type: "market", qty: 10 }, 100).ok);                                 // cost 1000 + fee 1
near(a.cash, 8999, "cash after buy"); near(a.pos.X.avg, 100.1, "avg includes fee");
E.place(a, { sym: "X", side: "buy", type: "market", qty: 10 }, 120);                                              // cost 1200 + 1.2
near(a.pos.X.avg, (1001 + 1201.2) / 20, "avg after 2 buys");
const r = E.place(a, { sym: "X", side: "sell", type: "market", qty: 5 }, 130);                                    // proceeds 650 - 0.65
near(r.order.realized, 649.35 - 5 * a.pos.X.avg, "realized P/L"); near(a.realized, r.order.realized, "account realized");
assert.strictEqual(E.place(a, { sym: "X", side: "sell", type: "market", qty: 99 }, 130).error, "Insufficient holdings");
const lim = E.place(a, { sym: "X", side: "buy", type: "limit", qty: 10, limit: 90 }, 130);                       // price above limit: stays open
assert.strictEqual(lim.order.status, "open"); assert.ok(E.available(a) < a.cash);                                  // cash reserved
assert.strictEqual(E.match(a, { X: 95 }), 0); assert.strictEqual(E.match(a, { X: 89 }), 1);                       // fills when price <= limit
assert.strictEqual(lim.order.status, "filled"); near(lim.order.price, 89, "limit fills at market price");
const l2 = E.place(a, { sym: "X", side: "sell", type: "limit", qty: 5, limit: 200 }, 130);
assert.strictEqual(E.place(a, { sym: "X", side: "sell", type: "market", qty: 21 }, 130).error, "Insufficient holdings"); // 25 owned, 5 reserved, 20 available
assert.ok(E.cancel(a, l2.order.id)); assert.strictEqual(l2.order.status, "cancelled");
const s = E.stats(a, { X: 100 }); near(s.total, a.cash + a.pos.X.q * 100, "total value");
console.log("All engine tests passed");

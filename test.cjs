const { audit, simulate } = require("./docs/audit.js"),
  assert = require("node:assert/strict");
const base = "id,status,cents\na,paid,80000\nb,paid,40000";
const data = base + "\nc,refund,20000\nd,pending,15000\nb,paid,40000";
for (const mode of ["campaign", "bonus", "forecast"]) {
  const r = simulate(data, "1500", mode);
  assert.equal(r.safe.amount, 100000);
  assert.equal(r.raw.amount, 195000);
  assert(r.changed);
  assert.equal(simulate(data, "1000", mode).changed, false);
  assert.equal(simulate(data, "1000.01", mode).changed, true);
  assert.equal(simulate(data, "1950.01", mode).changed, false);
}
for (const row of ["b,paid,9", "A5,unknown,1", "B,paid,-1"])
  assert.throws(() => audit(data + "\n" + row));
for (let i = 1; i <= 500; i++) {
  const csv = base + "\nr,refund," + i + "\nr,refund," + i;
  const r = simulate(csv, "1200", "bonus");
  assert.equal(r.safe.amount, 120000 - i);
  assert.equal(r.drift, 3 * i);
}
console.log("Contract tests passed");
for (let target = 1; target <= 2000; target++) {
  const result = simulate(data, String(target), "campaign");
  const path = result.corrections;
  const costs = result.effects.map((e) => e.value - e.delta);
  let best = Infinity;
  for (let mask = 0; mask < 32; mask++) {
    const subset = costs.filter((_, i) => mask & (1 << i));
    if (result.raw.amount - subset.reduce((a, b) => a + b, 0) < result.target)
      best = Math.min(best, subset.length);
  }
  assert.equal(path.length, Number.isFinite(best) ? best : 0);
  if (path.length) assert(path.at(-1).remaining < result.target);
}
console.log("2,000 targets checked against 32 subsets each");

function audit(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== "id,status,cents" || !lines.length)
    throw Error("Expected id,status,cents and at least one payment.");
  let net = 0,
    gross = 0,
    seen = new Map(),
    effects = [];
  for (const [i, line] of lines.entries()) {
    if (!/^[\w-]+,(paid|refund|pending),\d{1,12}$/.test(line))
      throw Error(
        "Check row " +
          (i + 2) +
          ". Use a simple ID, paid/refund/pending and integer cents.",
      );
    const [id, status, raw] = line.split(","),
      value = Number(raw);
    let reason = seen.has(id)
      ? "Replay"
      : status === "refund"
        ? "Refund"
        : status === "pending"
          ? "Pending"
          : "Settled";
    const delta =
      reason === "Settled" ? value : reason === "Refund" ? -value : 0;
    if (seen.has(id) && seen.get(id) !== line)
      throw Error("Conflicting event ID on row " + (i + 2));
    seen.set(id, line);
    net += delta;
    gross += value;
    if (!Number.isSafeInteger(gross)) throw Error("Total exceeds safe range.");
    effects.push({ id, reason, value, delta });
  }
  return { net, gross, effects };
}
function simulate(csv, limit, mode) {
  if (csv.length > 50000) throw Error("Use at most 50,000 characters.");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(limit))
    throw Error("Enter a positive USD target with up to two decimal places.");
  const target = Math.round(Number(limit) * 100);
  if (!target) throw Error("Target must exceed zero.");
  const { gross, net, effects } = audit(csv);
  const policy = {
    campaign: ["Release campaign", "Hold campaign"],
    bonus: ["Approve bonus", "Hold bonus"],
    forecast: ["Report target met", "Report shortfall"],
  }[mode];
  if (!Array.isArray(policy)) throw Error("Unknown policy.");
  function run(amount, tool) {
    const met = amount >= target;
    return {
      tool,
      amount,
      met,
      margin: amount - target,
      action: policy[met ? 0 : 1],
    };
  }
  const raw = run(gross, "sum_events"),
    safe = run(net, "net_sales");
  return {
    mode,
    target,
    raw,
    safe,
    changed: raw.met !== safe.met,
    drift: gross - net,
    effects,
    corrections: minimumCorrections(effects, gross, net, target),
  };
}
if (typeof module !== "undefined") module.exports = { audit, simulate };

// The largest k reductions bound every k-row selection from above.
function minimumCorrections(effects, gross, net, target) {
  if (gross < target || net >= target) return [];
  const ranked = effects
    .map((e, i) => ({ row: i + 1, reason: e.reason, cut: e.value - e.delta }))
    .sort((a, b) => b.cut - a.cut);
  const path = [];
  let remaining = gross;
  for (const e of ranked) {
    remaining -= e.cut;
    path.push({ ...e, remaining });
    if (remaining < target) break;
  }
  return path;
}

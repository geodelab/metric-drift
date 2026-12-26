const $ = (id) => document.getElementById(id);
const usd = (n) =>
  (n / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n % 100 ? 2 : 0,
  });
const base = "id,status,cents\nA1,paid,80000\nA2,paid,40000";
const feeds = [
  base + "\nA3,refund,20000\nA4,pending,15000\nA2,paid,40000",
  base,
  base + "\nR1,refund,90000\nR2,refund,50000",
  base + "\nA1,paid,80000\nA1,paid,80000",
];
let report,
  page = 0,
  exceptions = false,
  timer;
function chart({ effects, target }) {
  let a = [0],
    b = [0];
  for (const e of effects) {
    a.push(a.at(-1) + e.value);
    b.push(b.at(-1) + e.delta);
  }
  const lo = Math.min(...b),
    hi = Math.max(target, ...a);
  const y = (n) => 220 - (195 * (n - lo)) / (hi - lo),
    x = (i) => (600 * i) / effects.length + 10;
  const line = (arr) => arr.map((v, i) => x(i) + "," + y(v)).join(" ");
  const draw = (arr, color) =>
    '<polyline fill="none" stroke="' +
    color +
    '" stroke-width="4" stroke-linejoin="round" points="' +
    line(arr) +
    '"/>' +
    arr
      .map((v, i) =>
        arr.length > 32 && i < arr.length - 1
          ? ""
          : '<circle cx="' +
            x(i) +
            '" cy="' +
            y(v) +
            '" r="5" fill="' +
            color +
            '" stroke="white" stroke-width="2"><title>After ' +
            i +
            " events: " +
            usd(v) +
            "</title></circle>",
      )
      .join("");
  $("chart").innerHTML =
    '<svg viewBox="0 0 620 246" role="img" aria-label="Cumulative raw and net sales by event. Shading shows their difference.">' +
    [25, 90, 155, 220]
      .map((v) => '<path d="M10 ' + v + 'h600" stroke="#e9eaf3"/>')
      .join("") +
    '<polygon fill="#ede9ff" points="' +
    line(a) +
    " " +
    line(b).split(" ").reverse().join(" ") +
    '"/><path stroke="#8991a6" stroke-dasharray="6 5" d="M10 ' +
    y(target) +
    'h600"/><text x="15" y="' +
    (y(target) - 7) +
    '" fill="#545d79" font-size="14">Target</text>' +
    draw(a, "#7444ff") +
    draw(b, "#00876c") +
    "</svg>";
}
function rows() {
  const list = report.effects.filter((e) => !exceptions || e.value !== e.delta);
  $("body").replaceChildren();
  for (const e of list.slice(page * 8, page * 8 + 8)) {
    const tr = $("body").insertRow();
    for (const v of [
      e.id,
      e.reason,
      usd(e.value),
      usd(e.delta),
      usd(e.value - e.delta),
    ])
      tr.insertCell().textContent = v;
  }
  $("page").textContent = list.length
    ? page + 1 + " / " + Math.ceil(list.length / 8)
    : "No differences";
  $("prev").disabled = !page;
  $("next").disabled = (page + 1) * 8 >= list.length;
  $("filter").textContent = exceptions ? "Show all" : "Show exceptions";
}
function replay(animated) {
  const { raw, safe, changed } = report;
  const panel = (r) =>
    "<div class=path><small>" +
    r.tool +
    "() · " +
    usd(r.amount) +
    "</small><b>" +
    r.action +
    "</b>" +
    usd(Math.abs(r.margin)) +
    (r.met ? " above or at target" : " below target") +
    "</div>";
  $("paths").innerHTML = panel(raw);
  $("verdict").textContent = "Checking settlement rules…";
  const finish = () => {
    $("paths").innerHTML += panel(safe);
    $("verdict").textContent = changed
      ? "↳ Decision flipped by the data contract."
      : "Same decision under both definitions.";
  };
  if (animated) timer = setTimeout(finish, 750);
  else finish();
}
function render(animated = false) {
  $("answer").textContent = "";
  clearTimeout(timer);
  try {
    report = simulate(
      feeds[$("feed").selectedIndex],
      $("limit").value,
      $("mode").value,
    );
    $("error").textContent = "";
    $("report").hidden = false;
    $("export").disabled = false;
    $("raw").textContent = usd(report.raw.amount);
    $("net").textContent = usd(report.safe.amount);
    $("gap").textContent = usd(report.drift);
    $("target").textContent = "Target " + usd(report.target);
    $("count").textContent = report.effects.length + " EVENTS";
    $("question").textContent =
      $("mode").selectedOptions[0].text +
      " if sales reach " +
      usd(report.target) +
      ".";
    const sums = new Map();
    for (const e of report.effects)
      if (e.value !== e.delta)
        sums.set(e.reason, (sums.get(e.reason) || 0) + e.value - e.delta);
    $("why").textContent =
      (sums.size
        ? [...sums].map(([k, v]) => k + " impact " + usd(v)).join(" · ")
        : "Raw and net amounts agree.") +
      " — Refunds change sign. Pending payments and exact replays contribute zero.";
    chart(report);
    showProof(report);
    const low = Math.max(1, report.safe.amount + 1),
      high = report.raw.amount;
    const setTarget = (c) => {
      $("limit").value = (c / 100).toFixed(2);
      render();
    };
    $("band").textContent =
      low <= high
        ? usd(low) + " through " + usd(high)
        : "No positive target changes the decision";
    $("inside").disabled = low > high || low > 99999999999999;
    $("outside").disabled = low > high || high >= 99999999999999;
    $("inside").onclick = () => setTarget(low);
    $("outside").onclick = () => setTarget(high + 1);
    replay(animated);
    page = 0;
    rows();
  } catch (e) {
    $("report").hidden = true;
    $("error").textContent = e.message;
    $("export").disabled = true;
  }
}
$("feed").onchange = $("mode").onchange = $("limit").oninput = () => render();
$("play").onclick = () => render(true);
$("filter").onclick = () => {
  exceptions = !exceptions;
  page = 0;
  rows();
};
$("prev").onclick = () => {
  page--;
  rows();
};
$("next").onclick = () => {
  page++;
  rows();
};
$("edit").onclick = () => {
  $("issue").textContent = "";
  $("file").value = "";
  $("data").value = feeds[$("feed").selectedIndex];
  $("modal").showModal();
};
$("cancel").onclick = () => $("modal").close();
$("file").onchange = async () => {
  const f = $("file").files[0];
  if (!f) return;
  $("issue").textContent = "";
  $("data").value = "";
  if (f.size > 50000) {
    $("issue").textContent = "Maximum 50 KB";
    return;
  }
  $("data").value = await f.text();
};
$("apply").onclick = () => {
  try {
    audit($("data").value);
    feeds[4] = $("data").value;
    $("feed").options[4].disabled = false;
    $("feed").selectedIndex = 4;
    $("modal").close();
    render();
  } catch (e) {
    $("issue").textContent = e.message;
  }
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            units: "USD cents",
            simulation: true,
            feed: $("feed").selectedOptions[0].text,
            ...report,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.download = "metric-drift.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
render();
const native = location.origin === "http://127.0.0.1:4317";
$("local").hidden = false;
if (!native) {
  $("local").querySelector("h2").textContent = "Browser AI · FLAN-T5 Small";
  $("ask").textContent = "Run live AI";
  $("local").querySelector("p").textContent =
    "First run downloads ~120 MB from Hugging Face and jsDelivr. Inference runs on this device. No CSV or totals are uploaded. Compare two model answers against the rule.";
}
let engine;
async function browserAI(r) {
  if (!engine) {
    const { env, pipeline } =
      await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    const progress = {};
    engine = await pipeline("text2text-generation", "Xenova/flan-t5-small", {
      revision: "311454e83bc784267fd7eef5940ee854144abbec",
      device: "wasm",
      dtype: "q8",
      progress_callback: (e) => {
        if (e.status === "progress") {
          progress[e.file] = e.loaded;
          $("ask").textContent =
            "Loading · " +
            Math.round(
              Object.values(progress).reduce((a, b) => a + b, 0) / 1e6,
            ) +
            " MB";
        }
      },
    });
  }
  $("ask").textContent = "Comparing…";
  async function predict(n) {
    const [out] = await engine(
      "Revenue is " +
        (n / 100).toFixed(2) +
        " dollars. The target is " +
        (r.target / 100).toFixed(2) +
        " dollars. Is revenue greater than or equal to the target? Answer yes or no.",
      { max_new_tokens: 5, do_sample: false },
    );
    return (
      out.generated_text.trim().toUpperCase().replace(/[.!]$/, "") ||
      "NO ANSWER"
    );
  }
  return {
    raw: await predict(r.raw.amount),
    safe: await predict(r.safe.amount),
  };
}
$("ask").onclick = async () => {
  const r = report;
  delete r.model;
  $("ask").disabled = true;
  $("answer").textContent = "Starting on-device inference…";
  try {
    let ai;
    if (native) {
      const response = await fetch("/infer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw: r.raw.amount,
          net: r.safe.amount,
          target: r.target,
          mode: r.mode,
        }),
      });
      if (!response.ok) throw Error();
      ai = await response.json();
    } else ai = await browserAI(r);
    if (report !== r) return;
    r.model = {
      name: native ? "Qwen2.5-0.5B-Instruct Q4_K_M" : "Xenova/flan-t5-small q8",
      ...ai,
    };
    $("answer").replaceChildren();
    for (const key of ["raw", "safe"]) {
      const el = document.createElement("div");
      const ok = ai[key] === (r[key].met ? "YES" : "NO");
      el.className = ok ? "match" : "review";
      el.textContent =
        (key === "raw" ? "Raw sum" : "Net sales") +
        " · " +
        usd(r[key].amount) +
        " → " +
        ai[key] +
        (ok ? " · Matches rule" : " · Disagrees with rule — review required");
      $("answer").append(el);
    }
  } catch (e) {
    console.error(e);
    engine = null;
    if (r === report)
      $("answer").textContent = native
        ? "Restart the local server and retry."
        : "Could not load browser AI. Check your connection or retry in desktop Chrome. The rule replay still works.";
  } finally {
    $("ask").disabled = false;
    $("ask").textContent = native ? "Ask Qwen" : "Run live AI";
  }
};

function showProof(r) {
  const path = r.corrections;
  $("steps").hidden = !path.length;
  $("minimum").textContent = path.length
    ? "Minimum to flip: " +
      path.length +
      " correction" +
      (path.length === 1 ? "" : "s")
    : "No reversal at this target";
  $("basis").textContent = path.length
    ? "Try one minimum set, largest impact first. This tests the decision only. Full reconciliation still matters."
    : "Raw and net sales give the same decision. Try another target or feed.";
  if (!path.length) return;
  const step = $("step");
  step.max = path.length;
  step.value = 0;
  function update() {
    const i = Number(step.value),
      e = path[i - 1],
      total = e ? e.remaining : r.raw.amount;
    $("partial").textContent =
      usd(total) + " · " + (total >= r.target ? r.raw.action : r.safe.action);
    $("detail").textContent = i
      ? i +
        " of " +
        path.length +
        " · Event " +
        e.row +
        " · " +
        e.reason +
        " subtracts " +
        usd(e.cut) +
        (i === path.length
          ? ". Decision reversed. Full net " + usd(r.safe.amount) + "."
          : ". Even the largest " +
            (i === 1 ? "correction is" : "corrections are") +
            " insufficient.")
      : "Start with the raw sum. Target " + usd(r.target) + ".";
    $("advance").textContent =
      i === path.length ? "Reset replay" : "Next correction →";
  }
  step.oninput = update;
  $("advance").onclick = () => {
    step.value = (Number(step.value) + 1) % (path.length + 1);
    update();
  };
  update();
}

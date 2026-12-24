import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const s = createServer(async (req, res) => {
  const f = req.url.slice(1) || "index.html";
  if (!["index.html", "audit.js", "app.js", "style.css"].includes(f))
    return res.writeHead(404).end();
  res.setHeader(
    "Content-Type",
    f.endsWith("js")
      ? "text/javascript"
      : f.endsWith("css")
        ? "text/css"
        : "text/html",
  );
  res.end(await readFile("docs/" + f));
});
s.listen(4388, "127.0.0.1");
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 250));
  });
  p.on("requestfailed", (r) =>
    console.log(r.url().split("?")[0].slice(0, 100), r.failure()),
  );
  p.on("request", (r) => assert.equal(r.method(), "GET"));
  await p.goto(process.argv[2] || "http://127.0.0.1:4388/");
  await p.click("#ask");
  await p.waitForFunction(
    () => !document.querySelector("#ask").disabled,
    null,
    { timeout: 180000 },
  );
  console.log(await p.innerText("#answer"));
  assert.equal(await p.locator("#answer div").count(), 2);
  await p.screenshot({ path: "browser.png", fullPage: true });
  await p.context().setOffline(true);
  await p.fill("#limit", "900");
  assert.equal(await p.innerText("#answer"), "");
  await p.click("#ask");
  await p.waitForSelector("#answer div");
  console.log("Offline rerun:", await p.innerText("#answer"));
} finally {
  await b.close();
  s.close();
}

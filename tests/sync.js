import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const url = "https://pollos-hermanos-nine.vercel.app";
const { QA_EMAIL, QA_PASS } = process.env;
if (!QA_EMAIL?.endsWith("@example.invalid") || !QA_PASS)
  throw Error("Solo cuentas de prueba");
const root = await mkdtemp(join(tmpdir(), "pollos-e2e-"));
const contexts = new Set();
async function device(name, login) {
  const c = await chromium.launchPersistentContext(join(root, name), {
    channel: "chrome",
    viewport: { width: 380, height: 810 },
  });
  contexts.add(c);
  const p = c.pages()[0];
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => console.log(e.name));
  p.on("response", (r) => {
    if (r.url().includes("/rest/v1/movimientos"))
      console.log(name, r.request().method(), r.status());
  });
  await p.addInitScript(() => (window.speechSynthesis.speak = () => {}));
  await p.goto(url);
  if (login) {
    await p.click("#settings");
    await p.fill("#email", QA_EMAIL);
    await p.fill("#pass", QA_PASS);
    await p.click("#login .yes");
  }
  await synced(p);
  console.log(
    name,
    login ? "sesión iniciada" : "sesión recuperada",
    await p.innerText("#aves"),
  );
  return p;
}
const synced = (p) =>
  p.locator("#status").filter({ hasText: "Cuentas sincronizadas" }).waitFor();
async function add(p, s) {
  await p.click("#manual");
  await p.fill("#phrase", s);
  await p.click("#text button");
  await p.click("#yes");
}
async function count(p, n) {
  await p.waitForFunction(
    (n) => document.getElementById("aves").innerText === String(n),
    n,
    { timeout: 140000 },
  );
}
try {
  let a = await device("A", true),
    b = await device("B", true);
  const initial = Number(await a.innerText("#aves"));
  assert.equal(await b.innerText("#aves"), String(initial));
  const n = initial + 20;
  await add(a, "Compré veinte pollitos por veinte mil");
  await synced(a);
  console.log("Compra enviada");
  await b.reload();
  await count(b, n);
  console.log("Compra recibida en B", await b.innerText("#gastos"));
  await a.context().close();
  a = await device("A", false);
  await count(a, n);
  await a.context().setOffline(true);
  await add(a, "Se murieron dos pollos");
  await count(a, n - 2);
  assert.equal(await b.innerText("#aves"), String(n));
  console.log("A sin red", await a.innerText("#status"));
  await a.context().setOffline(false);
  await synced(a);
  await b.bringToFront();
  const start = Date.now();
  await count(b, n - 2);
  console.log(
    "B ve reconexión sin recargar en segundos",
    (Date.now() - start) / 1000,
  );
  await add(b, "Vendí tres pollos por treinta mil");
  await synced(b);
  await a.reload();
  await count(a, n - 5);
  await synced(a);
  assert.equal(await a.innerText("#ventas"), await b.innerText("#ventas"));
  console.log("Venta recibida en A", await a.innerText("#ventas"));
  await b.context().close();
  b = await device("B", false);
  await count(b, n - 5);
  for (const p of [a, b]) {
    await p.reload();
    await synced(p);
    assert.equal(await p.innerText("#aves"), String(n - 5));
  }
  console.log("OK, conteo final en ambos", n - 5);
} finally {
  await Promise.all([...contexts].map((c) => c.close()));
  await rm(root, { recursive: true, force: true });
}

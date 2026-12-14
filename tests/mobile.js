import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 810 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (err) => console.error(err));
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: window.frase }]] });
      }
      abort() {}
    };
    window.speechSynthesis.speak = (u) => {
      window.said = u.text;
    };
  });
  await page.goto(process.argv[2] || "http://127.0.0.1:4186");
  await page.waitForSelector("#login");
  assert.equal(await page.isVisible("#ledger"), false);
  await page.screenshot({ path: "/tmp/ph-acceso.png" });
  await page.click("#toggle");
  assert.equal(await page.innerText("#enter"), "Crear cuenta");
  await page.click("#toggle");
  const { QA_EMAIL, QA_PASS } = process.env;
  assert(QA_EMAIL?.endsWith("@example.invalid"));
  await page.fill("#email", QA_EMAIL);
  await page.fill("#pass", QA_PASS);
  await page.click("#enter");
  await page.waitForSelector('#status[data-state="Sincronizado"]', {
    timeout: 15000,
  });
  if (await page.isVisible("#later")) await page.click("#later");
  const initial = Number(await page.innerText("#aves"));
  const expenses = () =>
    page.innerText("#gastos").then((s) => Number(s.replace(/\D/g, "")));
  const initialExpenses = await expenses();

  await page.screenshot({ path: "/tmp/ph-inicio.png" });
  async function voz(frase, action = "yes") {
    await page.evaluate((f) => (window.frase = f), frase);
    await page.click("#mic");
    await page.click("#finish");
    await page.waitForSelector("#yes");
    if (action === "cancel")
      assert.match(await page.evaluate(() => window.said), /20000 bolívares/);
    await page.click(action === "cancel" ? "#close" : "#" + action);
  }
  await voz("compré 20 pollitos por veinte mil", "cancel");
  assert.equal(await page.innerText("#aves"), String(initial));
  await voz("compré 20 pollitos por veinte mil");
  assert.equal(await expenses(), initialExpenses + 20000);
  await voz("se murieron dos");
  await voz("vendí 3 pollos de quince kilos por 30 mil");
  await page.waitForSelector('#status[data-state="Sincronizado"]');
  await page.reload();
  await page.waitForSelector(".row");
  assert.equal(await page.innerText("#aves"), String(initial + 15));
  await voz("deshaz lo último");
  assert.equal(await page.innerText("#aves"), String(initial + 18));
  await page.click("#manual");
  await page.selectOption("#tipo", "gasto");
  await page.fill("input[name=monto]", "500");
  await page.click("#form button");
  await page.click("#yes");
  assert.equal(await expenses(), initialExpenses + 20500);
  for (let width of [320, 390, 1140]) {
    await page.setViewportSize({ width, height: 850 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.screenshot({ path: "/tmp/ph-desktop.png" });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForSelector('#status[data-state="Sincronizado"]');
  await page.context().setOffline(true);
  await page.waitForSelector('#status[data-state="Sin conexión"]');
  await page.reload();
  await page.waitForSelector(".row");
  assert.equal(await page.innerText("#aves"), String(initial + 18));
  console.log("OK");
} finally {
  await browser.close();
}

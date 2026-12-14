import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 810 } });
  page.setDefaultTimeout(3500);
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
  await page.waitForSelector("#first");
  await page.screenshot({ path: "/tmp/ph-inicio.png" });
  async function voz(frase, action = "yes") {
    await page.evaluate((f) => (window.frase = f), frase);
    await page.click("#mic");
    if (action === "cancel")
      assert.match(await page.evaluate(() => window.said), /20000 bolívares/);
    await page.click("#" + action);
  }
  await voz("compré 20 pollitos por veinte mil", "cancel");
  assert.equal(await page.innerText("#aves"), "0");
  await voz("compré 20 pollitos por veinte mil");
  assert.match(await page.innerText("#gastos"), /20\.000 VES/);
  await voz("se murieron dos");
  await voz("vendí 3 pollos de quince kilos por 30 mil");
  await page.reload();
  await page.waitForSelector(".row");
  assert.equal(await page.innerText("#aves"), "15");
  await voz("deshaz lo último");
  assert.equal(await page.innerText("#aves"), "18");
  await page.click("#manual");
  await page.selectOption("#tipo", "gasto");
  await page.fill("input[name=monto]", "500");
  await page.click("#form button");
  await page.click("#yes");
  assert.equal((await page.innerText("#gastos")).replace(/\D/g, ""), "20500");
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
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector(".row");
  assert.equal(await page.innerText("#aves"), "18");
  console.log("OK");
} finally {
  await browser.close();
}

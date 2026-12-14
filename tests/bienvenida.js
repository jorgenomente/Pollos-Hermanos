import { chromium } from "playwright";
import assert from "node:assert/strict";
const { QA_EMAIL, QA_PASS } = process.env;
assert(QA_EMAIL?.endsWith("@example.invalid"));
const url = process.argv[2] || "http://127.0.0.1:4187";
assert(
  ["http://127.0.0.1:4187", "https://pollos-hermanos-nine.vercel.app"].includes(
    url,
  ),
);
const browser = await chromium.launch({ channel: "chrome" });
async function login() {
  const page = await browser.newPage({ viewport: { width: 375, height: 780 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: window.frase }]] });
      }
      abort() {}
    };
    window.speechSynthesis.speak = (u) => (window.said = u.text);
  });
  await page.goto(url);
  await page.fill("#email", QA_EMAIL);
  await page.fill("#pass", QA_PASS);
  await page.click("#enter");
  await page.waitForSelector('#status[data-state="Sincronizado"]');
  return page;
}
try {
  const p = await login();
  async function speak(frase, button = "#answer") {
    await p.evaluate((f) => (window.frase = f), frase);
    await p.click(button);
  }
  await p.click("#begin");
  await p.screenshot({ path: "/tmp/ph-guia.png" });
  assert.match(await p.evaluate(() => window.said), /pollos tienes/);
  await speak("treinta y cinco pollos");
  await speak("No me acuerdo");
  await p.reload();
  await p.click("#begin");
  assert.match(await p.innerText(".question"), /alimento te queda/);
  await speak("dos");
  await p.waitForSelector(".warn");
  await speak("dos sacos y medio");
  await speak("ocho mil bolívares");
  await speak("no sé");
  assert.equal(await p.locator(".dato").count(), 5);
  await p.click('[data-step="4"]');
  await p.click("#write");
  await p.fill("#amount", "500");
  await p.click("#manualStart button");
  await p.screenshot({ path: "/tmp/ph-resumen.png" });
  assert.match(await p.innerText("#body"), /Sin dato/);
  assert.match(await p.innerText("#body"), /2,5 sacos/);
  assert.match(await p.evaluate(() => window.said), /8000 bolívares/);
  await speak("no", "#voiceYes");
  assert.equal(await p.locator(".row").count(), 0);
  await p.context().setOffline(true);
  await p.click("#saveStart");
  await p.waitForSelector(".warn");
  await p.context().setOffline(false);
  await p.waitForSelector('#status[data-state="Sincronizado"]');
  console.log(
    "Preguntas, pausa, desconocidos, edición, rechazo y desconexión OK",
  );
  if (process.argv.includes("--confirmar")) {
    await speak("sí", "#voiceYes");
    await p.waitForSelector(".row");
    const q = await login();
    for (const device of [p, q]) {
      await device.reload();
      await device.waitForSelector('#status[data-state="Sincronizado"]');
      assert.equal(await device.isVisible("dialog"), false);
      assert.equal(await device.innerText("#aves"), "35");
      assert.equal(await device.innerText("#gastos"), "8.500 VES");
      assert.equal(await device.locator(".row").count(), 1);
      await device.click(".row");
      assert.match(await device.innerText("#body"), /2,5 sacos/);
    }
    console.log("Dos perfiles y reapertura OK");
  }
} finally {
  await browser.close();
}

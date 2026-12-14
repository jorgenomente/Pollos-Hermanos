import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 760 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://*.supabase.co/**", (route) => {
    const r = route.request();
    if (r.url().includes("/auth/v1/token"))
      return route.fulfill({
        json: {
          access_token: "fake-local-voice-test",
          refresh_token: "fake",
          expires_in: 3600,
          token_type: "bearer",
          user: { id: "fake-user", email: "simulated@example.invalid" },
        },
      });
    if (r.method() === "GET" || r.method() === "HEAD")
      return route.fulfill({ json: [] });
    errors.push(r.method());
    return route.abort();
  });
  await p.addInitScript(() => {
    window.speechSynthesis.speak = () => {};
    window.SpeechRecognition = class {
      start() {
        window.engine = this;
      }
      abort() {
        this.onend();
      }
      stop() {
        this.onend();
      }
      emit(text, isFinal) {
        const part = [{ transcript: text }];
        part.isFinal = isFinal;
        this.onresult({ results: [part] });
      }
    };
  });
  await p.goto(process.argv[2] || "http://127.0.0.1:4187");
  await p.fill("#email", "simulated@example.invalid");
  await p.fill("#pass", "fake-test");
  await p.click("#enter");
  await p.click("#begin");
  async function start() {
    await p.click("#answer");
    assert(await p.isDisabled("#finish"));
    await p.evaluate(() => window.engine.onstart());
    assert.match(await p.innerText("#body"), /Habla ahora/);
  }
  await start();
  await p.evaluate(() => window.engine.onend());
  await p.waitForSelector("#dictated");
  await p.screenshot({ path: "/tmp/ph-dictado.png" });
  await p.fill("#dictated", "42");
  await p.click("#dictation button");
  assert.match(await p.innerText(".question"), /pagaste/);
  await p.click("#prev");
  await start();
  assert.equal(await p.evaluate(() => window.engine.lang), "es-ES");
  await p.evaluate(() => window.engine.emit("tengo 42 pollos", false));
  assert.equal(await p.innerText("#live"), "tengo 42 pollos");
  await p.click("#finish");
  assert.equal(await p.inputValue("#dictated"), "tengo 42 pollos");
  await p.click("#dictation button");
  await p.click("#prev");
  await start();
  await p.evaluate(() => window.engine.onerror({ error: "not-allowed" }));
  assert.match(await p.innerText("#body"), /permiso/);
  await p.click("#retry");
  await p.evaluate(() => {
    window.engine.emit("cuarenta", false);
    window.engine.emit("cuarenta y dos", true);
  });
  await p.click("#prev");
  await start();
  await p.evaluate(() => window.engine.emit("42 tengo 42 pollos", true));
  for (let i = 0; i < 4; i++) await p.click("#skip");
  assert.match(await p.innerText(".dato:first-of-type"), /42 pollos/);
  assert.deepEqual(errors, []);
  console.log(
    "OK voz y teclado, parciales, permisos, cierre sin texto, repetición, 42 pollos",
  );
} finally {
  await browser.close();
}

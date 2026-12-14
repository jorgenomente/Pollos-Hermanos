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
  const records = [];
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
      return route.fulfill({ json: records });
    if (r.method() === "POST" && r.url().includes("/rest/v1/movimientos")) {
      records.push(...[r.postDataJSON()].flat());
      return route.fulfill({ status: 201, body: "" });
    }
    errors.push(r.method());
    return route.abort();
  });
  await p.addInitScript(() => {
    let speaking = false;
    Object.defineProperty(window.speechSynthesis, "speaking", {
      get: () => speaking,
    });
    window.speechSynthesis.speak = (u) => {
      (window.lecturas ??= []).push(u.text);
      speaking = !!window.rapid;
    };
    window.speechSynthesis.cancel = () => {
      speaking = false;
    };

    window.SpeechRecognition = class {
      start() {
        if (window.speechSynthesis.speaking) throw Error("lectura activa");
        window.engine = this;
        window.turns = (window.turns || 0) + 1;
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
  await p.click("#finish");
  await p.waitForSelector("#dictated");
  await p.screenshot({ path: "/tmp/ph-dictado.png" });
  await p.fill("#dictated", "42");
  await p.click("#dictation button");
  assert.match(await p.innerText(".question"), /pagaste/);
  await p.click("#prev");
  await start();
  assert.equal(await p.evaluate(() => window.engine.lang), "es-ES");
  await p.evaluate(() => window.engine.emit("tengo 42 pollos", false));
  assert.equal(await p.inputValue("#live"), "tengo 42 pollos");
  await p.click("#finish");
  await p.waitForSelector(".question");
  await p.click("#prev");
  await start();
  await p.evaluate(() => window.engine.onerror({ error: "not-allowed" }));
  await p.waitForSelector("#dictated");
  assert.match(await p.innerText("#body"), /permiso/);
  await p.click("#retry");
  await p.evaluate(() => {
    window.engine.emit("cuarenta", false);
    window.engine.emit("cuarenta y dos", true);
  });
  await p.click("#finish");
  await p.click("#prev");
  await start();
  await p.evaluate(() => {
    window.rapid = true;
    window.engine.emit("42 tengo 42 pollos", true);
  });
  await p.click("#finish");
  await p.waitForSelector(".question");
  async function voice(button, text, late = false) {
    const previous = await p.evaluate(() => window.turns);
    await p.click(button);
    await p.waitForFunction((n) => window.turns > n, previous);

    await p.evaluate(
      ({ text, late }) => {
        const engine = window.engine;
        engine.onstart();
        engine.emit(text.split(" ")[0], false);
        if (late) engine.onend();
        engine.emit(text, true);
        if (!late) engine.onend();
        setTimeout(() => engine.emit("999", true), 300);
      },
      { text, late },
    );
    assert.equal(await p.inputValue("#live"), text);
    await p.click("#finish");
    await p.waitForSelector("#live", { state: "hidden" });
  }
  await voice("#answer", "cinco mil bolívares", true);
  await voice("#answer", "dos sacos y medio");
  await voice("#answer", "gasté ocho mil");
  await voice("#answer", "no me acuerdo");
  const review = await p.innerText("#body");
  for (const val of [
    "42 pollos",
    "5.000 VES",
    "2,5 sacos",
    "8.000 VES",
    "Sin dato",
  ])
    assert(review.includes(val), review);
  await voice("#voiceYes", "sí");
  await p.waitForSelector(".row");
  assert.equal(await p.innerText("#aves"), "42");
  assert.equal(await p.innerText("#gastos"), "13.000 VES");
  const before = await p.evaluate(() => window.turns);
  await p.click("#mic");
  await p.waitForFunction((n) => window.turns > n, before);
  await p.evaluate(() => {
    window.engine.emit("vendí dos pollos", true);
    window.engine.onend();
  });
  await p.waitForFunction((n) => window.turns > n + 1, before);
  await p.evaluate(() => window.engine.onstart());
  await p.waitForTimeout(2000);
  assert.equal(await p.inputValue("#live"), "vendí dos pollos");
  await p.evaluate(() => window.engine.emit("por mil", true));
  await p.waitForTimeout(1200);
  assert.equal(await p.inputValue("#live"), "vendí dos pollos por mil");
  assert.equal(await p.innerText("#aves"), "42");
  await p.click("#finish");
  await p.click("#yes");
  assert.equal(await p.innerText("#aves"), "40");
  await voice("#mic", "cuántos pollos tengo");
  assert.match(await p.innerText("#body"), /40 pollos/);
  await p.click("#ok");
  const prevTurn = await p.evaluate(() => window.turns);
  await p.click("#mic");
  await p.waitForFunction((n) => window.turns > n, prevTurn);
  await p.evaluate(() => window.engine.onstart());
  assert.equal(await p.inputValue("#live"), "");
  assert.equal(await p.locator("#keyboard, #cancel, meter").count(), 0);
  await p.screenshot({ path: "/tmp/ph-escucha.png" });
  await p.evaluate(() => window.engine.emit("gasté doscientos", false));
  await p.click("#live");
  assert.equal(await p.inputValue("#dictated"), "gasté doscientos");
  await p.fill("#dictated", "gasté cien en comida");
  await p.evaluate(() => window.engine.emit("mil", true));
  assert.equal(await p.inputValue("#dictated"), "gasté cien en comida");
  await p.click("#dictation button");
  await p.click("#close");
  assert.equal(await p.innerText("#gastos"), "13.000 VES");
  assert.equal(records.length, 2);
  await voice("#mic", "compré una jaula para los pollos por cinco mil");
  await p.click("#yes");
  assert.match(await p.innerText("#history"), /Una jaula para los pollos/);
  assert.equal(await p.innerText("#aves"), "40");
  await voice("#mic", "compré 20 kilos de alimento");
  await voice("#amount", "tres mil quinientos");
  await p.click("#yes");
  assert.equal(await p.innerText("#aves"), "40");
  assert.match(await p.innerText("#history"), /20 kilos de alimento/);
  await voice("#mic", "compré 30 pollitos");
  await voice("#amount", "diez mil");
  assert.equal(await p.innerText("#aves"), "40");
  await p.click("#yes");
  assert.equal(await p.innerText("#aves"), "70");
  assert.equal(await p.innerText("#gastos"), "31.500 VES");
  await voice(
    "#mic",
    "hoy vendí treinta apoyos y gane doscientos mil bolívares",
  );
  assert.match(await p.innerText("#body"), /30 pollos y recibiste 200.000 VES/);
  assert.equal(await p.innerText("#aves"), "70");
  await p.click("#close");
  assert.equal(records.length, 5);
  const compra = "compare treinta pollos por ochenta mil bolívares";
  await voice("#mic", compra);
  assert.deepEqual(
    await p
      .locator("#body button")
      .allInnerTexts()
      .then((texts) => texts.map((t) => t.trim())),
    ["Sí, guardar", "Repetir"],
  );
  const antes = await p.evaluate(() => window.lecturas);
  await p.click("#repeat");
  assert.deepEqual(await p.evaluate(() => window.lecturas), [
    ...antes,
    antes.at(-1),
  ]);
  assert.equal(records.length, 5);
  await p.screenshot({ path: "/tmp/confirmacion-pollos.png" });
  assert.match(
    await p.innerText("#body"),
    /compraste 30 pollos y pagaste 80.000 VES en total/,
  );
  assert.equal(await p.innerText("#aves"), "70");
  assert.equal(await p.innerText("#gastos"), "31.500 VES");
  await p.click("#close");
  assert.equal(records.length, 5);
  await voice("#mic", "compare treinta apoyos por ochenta mil bolívares");
  await p.click("#yes");
  assert.equal(await p.innerText("#aves"), "100");
  assert.equal(await p.innerText("#gastos"), "111.500 VES");
  await voice("#mic", "compare precios");
  await p.click("#write");
  assert.equal(await p.inputValue("#phrase"), "compare precios");
  console.log(
    "OK compra con compare y apoyos, cancelación, confirmación y corrección manual",
  );
  assert.equal(await p.innerText("#aves"), "100");
  console.log(
    "OK cinco turnos, respuesta tardía, confirmación, venta, consulta y cancelación",
  );
  assert.deepEqual(errors, []);
  console.log(
    "OK voz y teclado, parciales, permisos, cierre sin texto, repetición, 42 pollos",
  );
} finally {
  await browser.close();
}

import fs from "node:fs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const browser = process.env.WEBKIT
  ? await webkit.launch({ timeout: 20000 })
  : await chromium.launch({ channel: "chrome" });
try {
  console.log("Browser", browser.version());
  const p = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile/15E148 Safari/604.1",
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

  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 260));
  });
  p.on("pageerror", (e) => console.error(e.message));
  p.on("requestfailed", (r) => console.error(r.url().slice(0, 110)));
  let downloads = 0;
  p.on("response", (r) => {
    if (r.url().includes("es-042")) {
      downloads++;
      console.log("Model", r.status());
    }
  });
  const url = process.argv[2] || "http://127.0.0.1:4187";
  if (url.includes("127.0.0.1"))
    await p.route(url + "/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "Content-Security-Policy": JSON.parse(fs.readFileSync("vercel.json"))
            .headers[1].headers[0].value,
        },
      });
    });
  await p.addInitScript(() => {
    if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
    const fakeStream = async () => {
      const ctx = new AudioContext();
      const dst = ctx.createMediaStreamDestination();
      const src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(window.audio), (c) => c.charCodeAt(0)).buffer,
      );
      if (window.silence)
        for (let i = 0; i < src.buffer.numberOfChannels; i++)
          src.buffer.getChannelData(i).fill(0);
      src.connect(dst);
      await ctx.resume();
      src.start(ctx.currentTime + 0.35);
      if (window.secondClip) {
        const second = ctx.createBufferSource();
        second.buffer = await ctx.decodeAudioData(
          Uint8Array.from(atob(window.secondClip), (c) => c.charCodeAt(0))
            .buffer,
        );
        second.connect(dst);
        second.start(ctx.currentTime + src.buffer.duration + 4);
        second.onended = () => ctx.close();
      } else src.onended = () => ctx.close();
      return dst.stream;
    };
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: fakeStream },
    });
  });
  await p.goto(url);
  await p.waitForSelector("#voiceSetup");
  assert(!(await p.isVisible("#login")));
  await p.screenshot({ path: "/tmp/ph-preparar.png" });
  await p.click("#useBrowser");
  await p.reload();
  await p.waitForSelector("#login");
  assert.equal(downloads, 0);
  assert(!(await p.isVisible("#voiceSetup")));
  await p.evaluate(() => localStorage.removeItem("voz-local"));
  await p.reload();
  await p.click("#useLocal");
  await p.waitForSelector("#login", { timeout: 90000 });
  await p.reload();
  await p.waitForSelector("#login");
  assert(!(await p.isVisible("#voiceSetup")));
  await p.fill("#email", "simulated@example.invalid");
  await p.fill("#pass", "fake-test");
  await p.click("#enter");
  await p.click("#begin");
  assert(
    await p.evaluate(
      () => navigator.mediaDevices.getUserMedia.name === "fakeStream",
    ),
  );
  for (const [i, file] of [
    "ph42",
    "ph5000",
    "phstock",
    "phfood",
    "phunknown",
  ].entries()) {
    await p.evaluate(
      (s) => (window.audio = s),
      fs.readFileSync("/tmp/" + file + ".wav").toString("base64"),
    );
    await p.click("#answer");
    await p.waitForSelector("#live");
    assert(!(await p.isVisible("#useLocal")));
    await p.waitForFunction(
      () => document.querySelector("#live")?.value,
      null,
      { timeout: 20000 },
    );
    await p.waitForTimeout(i === 0 ? 16000 : 2600);
    assert(await p.isVisible("#live"));
    await p.click("#finish");
    await p.waitForSelector("#live", { state: "hidden", timeout: 26000 });
    console.log(file, await p.innerText("#body"));
    if (await p.isVisible("#dictated")) {
      console.log("partial", await p.inputValue("#dictated"));
      break;
    }
  }
  const review = await p.innerText("#body");
  for (const phrase of [
    "42 pollos",
    "5.000 VES",
    "2 sacos",
    "8.000 VES",
    "Sin dato",
  ])
    assert(review.includes(phrase), review);
  await p.click('[data-step="1"]');
  await p.evaluate(
    ([first, second]) => {
      window.audio = first;
      window.secondClip = second;
    },
    ["ph42", "ph5000"].map((file) =>
      fs.readFileSync("/tmp/" + file + ".wav").toString("base64"),
    ),
  );
  await p.click("#answer");
  await p.waitForFunction(
    () => /cuarenta.*cinco mil/.test(document.querySelector("#live")?.value),
    null,
    { timeout: 22000 },
  );
  console.log(
    "Dos audios con cuatro segundos de pausa",
    await p.inputValue("#live"),
  );
  await p.click("#close");
  await p.evaluate(() => {
    window.secondClip = null;
    window.silence = true;
  });
  await p.click("#answer");
  await p.waitForSelector("#voiceIcon.listening");
  await p.waitForTimeout(10000);
  assert.equal(await p.inputValue("#live"), "");
  assert(await p.isDisabled("#finish"));
  await p.click("#close");
  assert.match(await p.innerText("#body"), /pagaste/);
  console.log(
    "OK preparación inicial, recarga, silencio y cinco respuestas",
    downloads,
  );
  assert.equal(downloads, 1);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

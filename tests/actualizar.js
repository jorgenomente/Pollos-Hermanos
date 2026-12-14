import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import assert from "node:assert/strict";

const html = readFileSync("dist/index.html", "utf8");
const { version } = JSON.parse(readFileSync("dist/version.json", "utf8"));
let published = version;
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname === "/version.json") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ version: published }));
  }
  if (pathname === "/" || pathname === "/index.html") {
    res.setHeader("Content-Type", "text/html");
    return res.end(
      html.replace('content="' + version + '"', 'content="' + published + '"'),
    );
  }
  try {
    const file = readFileSync("dist" + pathname);
    res.setHeader(
      "Content-Type",
      { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" }[
        extname(pathname)
      ] || "application/octet-stream",
    );
    res.end(file);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 760 } });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://*.supabase.co/**", (route) => {
    if (route.request().url().includes("/auth/v1/token"))
      return route.fulfill({
        json: {
          access_token: "test",
          refresh_token: "test",
          expires_in: 3600,
          token_type: "bearer",
          user: { id: "test", email: "simulated@example.invalid" },
        },
      });
    return route.fulfill({
      json: [
        {
          id: "a",
          fecha: "2026-12-01",
          datos: { tipo: "inicio", cantidad: 30 },
        },
      ],
    });
  });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await p.fill("#email", "simulated@example.invalid");
  await p.fill("#pass", "fake-test");
  await p.click("#enter");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.click("#settings");
  assert.match(await p.innerText("#updateMsg"), new RegExp(version));
  await p.click("#update");
  await p.getByText("Ya tienes la última versión.").waitFor();
  await p.context().setOffline(true);
  await p.click("#update");
  await p.getByText("Conéctate a internet para actualizar.").waitFor();
  await p.context().setOffline(false);
  published = version === "abcd123" ? "abcd456" : "abcd123";
  await p.click("#update");
  await p.waitForURL("**/index.html?version=" + published);
  await p.click("#settings");
  assert.match(await p.innerText("#updateMsg"), new RegExp(published));
  assert.equal(await p.innerText("#aves"), "30");
  assert.deepEqual(errors, []);
  console.log(
    "OK PWA al día, sin conexión, cambio de versión, sesión y conteo",
  );
} finally {
  await browser.close();
  server.close();
}

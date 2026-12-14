import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  "/campo.svg",
  "/gallina.svg",
  ...readdirSync("dist/assets").map((s) => "/assets/" + s),
];
const hash = createHash("sha256");
for (let file of files)
  hash.update(readFileSync("dist" + (file === "/" ? "/index.html" : file)));
writeFileSync(
  "dist/sw.js",
  `
const cacheName="ph-${hash.digest("hex").slice(0, 16)}"
const files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(k=>k.startsWith('ph-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
 e.respondWith(caches.open(cacheName).then(c=>c.match(url.pathname)).then(hit=>hit||fetch(e.request)))
}
`,
);

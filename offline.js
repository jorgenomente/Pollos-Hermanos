import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  "/campo.svg",
  "/voz-pcm.js",
  "/gallina.svg",
  ...readdirSync("dist/assets")
    .filter((s) => !s.startsWith("vosk"))
    .map((s) => "/assets/" + s),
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
 if(url.origin===location.origin && url.pathname==='/vosk-008-worker.js' && e.request.method==='GET'){
   e.respondWith(caches.open(cacheName).then(async c=>{
    const cached=await c.match(url.pathname)
    if(cached)return cached
    const res=await fetch(e.request)
    if(res.ok)await c.put(url.pathname,res.clone()).catch(()=>{})
    return res
   }))
   return
 }
 if(e.request.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
 e.respondWith(caches.open(cacheName).then(c=>c.match(url.pathname)).then(hit=>hit||fetch(e.request)))
}
`,
);

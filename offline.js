import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  "/campo.svg",
  "/voz-pcm.js",
  "/gallina.svg",
  "/apple-touch-icon.png",
  "/pollo-192.png",
  "/pollo-512.png",
  "/pollo-maskable.png",
  ...readdirSync("dist/assets")
    .filter((s) => !s.startsWith("vosk"))
    .map((s) => "/assets/" + s),
];
const hash = createHash("sha256");
for (let file of files)
  hash.update(readFileSync("dist" + (file === "/" ? "/index.html" : file)));
const build = hash.digest("hex").slice(0, 16);
const version =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || build.slice(0, 7);
writeFileSync("dist/version.json", JSON.stringify({ version }));
writeFileSync(
  "dist/index.html",
  readFileSync("dist/index.html", "utf8").replace(
    "</head>",
    `<meta name="app-version" content="${version}"></head>`,
  ),
);
writeFileSync(
  "dist/sw.js",
  `
const cacheName="ph-${build}-${version}"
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
 // Busca la versión actual al abrir, sin recargar una anotación en curso.
 if(url.origin===location.origin && e.request.mode==='navigate' && e.request.method==='GET' && (url.pathname==='/'||url.pathname==='/index.html')){
   e.respondWith((async()=>{
     const controller=new AbortController()
     const timer=setTimeout(()=>controller.abort(),5000)
     try{
       const res=await fetch(e.request,{cache:'no-cache',signal:controller.signal})
       if(res.ok)return res
       return (await caches.match('/',{cacheName}))||res
     }catch(err){
       const cached=await caches.match('/',{cacheName})
       if(cached)return cached
       throw err
     }finally{clearTimeout(timer)}
   })())
   return
 }
 if(e.request.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
 e.respondWith(caches.open(cacheName).then(c=>c.match(url.pathname)).then(hit=>hit||fetch(e.request)))
}
`,
);

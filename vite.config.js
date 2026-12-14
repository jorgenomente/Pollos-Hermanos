import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
// Vosk 0.0.8 embeds a worker as a blob. Serve it separately so only the
// Emscripten worker needs dynamic code generation, never the main document.
const path = "/vosk-008-worker.js";
const lib = readFileSync("node_modules/vosk-browser/dist/vosk.js", "utf8");
const pattern = /createBase64WorkerFactory\('([A-Za-z0-9+/=]+)', null, false\)/;
const payload = lib.match(pattern)?.[1];
if (!payload) throw Error("Revisar el empaquetado de Vosk");
const worker = Buffer.from(payload, "base64");
export default defineConfig({
  optimizeDeps: { exclude: ["vosk-browser"] },
  plugins: [
    {
      name: "isolated-voice-worker",
      enforce: "pre",
      configureServer(server) {
        server.middlewares.use(path, (_, res) => {
          res.setHeader("Content-Type", "text/javascript");
          res.end(worker);
        });
      },
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: path.slice(1),
          source: worker,
        });
      },
      resolveId(id) {
        if (id === "vosk-browser") return "\0voz-es";
      },
      load(id) {
        if (id === "\0voz-es")
          return (
            lib
              .replace(pattern, 'function(){return new Worker("' + path + '")}')
              .replace("typeof exports === 'object'", "false")
              .replace("typeof define === 'function'", "false") +
            "\nexport const Model=globalThis.Vosk.Model;"
          );
      },
    },
  ],
});

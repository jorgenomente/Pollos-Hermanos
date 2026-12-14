let current;
export function preparar() {
  if (!current)
    current = import("vosk-browser")
      .then(
        ({ Model }) =>
          new Promise((resolve, reject) => {
            const model = new Model(
              new URL("/es-042.tar.gz", location.origin).href,
              -2,
            );
            const timeout = setTimeout(fail, 120000);
            function fail() {
              clearTimeout(timeout);
              model.terminate();
              reject(Error("modelo"));
            }
            model.on("load", (msg) => {
              if (!msg.result) return fail();
              clearTimeout(timeout);
              resolve(model);
            });
            model.on("error", () => {
              if (!model.ready) fail();
            });
          }),
      )
      .catch((error) => {
        current = null;
        throw error;
      });
  return current;
}

// El audio se entrega al reconocedor en el dispositivo, sin archivos de grabación.
export function capturar(loading, { estado, nivel, texto, terminado, error }) {
  let model,
    stream,
    ctx,
    node,
    recognizer,
    closed = false,
    ending = false,
    timer,
    quiet,
    heard = false;
  let pending = 0,
    words = [],
    last = "",
    audible = 0,
    finalizing = false;
  function silence() {
    clearTimeout(timer);
    clearTimeout(quiet);
    stream?.getTracks().forEach((t) => t.stop());
    node?.disconnect();
    if (node) node.port.onmessage = null;
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
  }
  function cancel() {
    if (closed) return;
    closed = true;
    silence();
    if (recognizer) {
      if (finalizing) model.unregisterRecognizer(recognizer.id);
      else recognizer.remove();
    }
  }
  function fail(code) {
    if (closed) return;
    cancel();
    error(code, last);
  }
  function timeout(ms, reason) {
    clearTimeout(timer);
    timer = setTimeout(() => fail(reason), ms);
  }
  function flush() {
    if (!ending || closed || pending || finalizing) return;
    finalizing = true;
    recognizer.retrieveFinalResult();
  }
  function finish() {
    if (closed || ending) return;
    if (!heard) return fail("silence");
    ending = true;
    silence();
    estado("Procesando…");
    timeout(12000, "local");
    flush();
  }
  function result(msg) {
    if (closed) return;
    const r = msg.result;
    if (r.text) words.push(r.text);
    if (finalizing) {
      const final = words.join(" ").trim();
      cancel();
      if (final) terminado(final);
      else error("unclear", last);
      return;
    }
    pending--;
    const draft = [...words, r.partial].filter(Boolean).join(" ");
    if (draft) {
      last = draft;
      texto(draft);
    }
    flush();
  }
  function sample({ data }) {
    if (closed || ending) return;
    let energy = 0;
    for (const x of data) energy += x * x;
    const rms = Math.sqrt(energy / data.length);
    nivel(Math.min(1, rms * 18));
    if (rms > 0.006) {
      audible += data.length / ctx.sampleRate;
      if (!heard && audible > 0.09) {
        heard = true;
        estado("Hay sonido");
        clearTimeout(timer);
        timer = setTimeout(finish, 15000);
      }
      if (heard) {
        clearTimeout(quiet);
        quiet = setTimeout(finish, 1600);
      }
    }
    pending++;
    recognizer.acceptWaveformFloat(data, ctx.sampleRate);
  }
  async function start() {
    try {
      ctx = new AudioContext();
      const running = ctx.resume();
      timeout(18000, "audio-capture");
      const recording = navigator.mediaDevices
        .getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
        .then((s) => {
          if (closed) s.getTracks().forEach((t) => t.stop());
          else stream = s;
          return s;
        });
      if (!ctx.audioWorklet) {
        recording.catch(() => {});
        throw Error("audio");
      }
      const [input] = await Promise.all([
        recording,
        running,
        ctx.audioWorklet.addModule("/voz-pcm.js"),
      ]);
      if (closed) return;
      model = await loading.catch(() => null);
      if (closed) return;
      if (!model) return fail("model");
      recognizer = new model.KaldiRecognizer(ctx.sampleRate);
      recognizer.on("result", result);
      recognizer.on("partialresult", result);
      recognizer.on("error", () => fail("local"));
      node = new AudioWorkletNode(ctx, "microfono");
      node.port.onmessage = sample;
      ctx.createMediaStreamSource(input).connect(node);
      node.connect(ctx.destination);
      estado("Habla ahora");
      timeout(9000, "silence");
    } catch (e) {
      fail(e.name === "NotAllowedError" ? "not-allowed" : "audio-capture");
    }
  }
  loading.catch(() => {});
  start();
  return { abort: cancel, finish };
}

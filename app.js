import { capturar, preparar } from "./voz-local.js";
import { guia, lineas, valor } from "./bienvenida.js";
import { saveOpening } from "./storage.js";
import "./style.css";
import {
  createElement,
  CircleHelp,
  Settings,
  ArrowDownLeft,
  ArrowUpRight,
  Mic,
  Volume2,
  Pencil,
  ChevronRight,
  X,
  Check,
  Cloud,
  WifiOff,
  Undo2,
} from "lucide";
import {
  concepto,
  fmt,
  normal,
  labels,
  total,
  interpretar,
  validar,
} from "./libro";
import { user, rows, save, start, status, db, importLocal } from "./storage";
const icons = {
  CircleHelp,
  Settings,
  ArrowDownLeft,
  ArrowUpRight,
  Mic,
  Volume2,
  Pencil,
  ChevronRight,
  X,
  Check,
  Cloud,
  WifiOff,
  Undo2,
};
const html = (s) =>
  s.replace(/@(\w+)/g, (m, k) =>
    Object.hasOwn(icons, k) ? createElement(icons[k]).outerHTML : m,
  );
const $ = (s) => document.getElementById(s);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("@", "&#64;");
document.body.innerHTML = html(document.body.innerHTML);
const modal = document.querySelector("dialog");
let t,
  rec,
  more = false;
const money = (n) => fmt(n / 100) + " VES";
function titulo(d) {
  if (d.apertura) return "Cuentas iniciales";
  if (d.tipo === "gasto" && d.nota) return concepto(d.nota) || d.nota;
  if (d.tipo === "alimento" && d.nota) return "Alimento · " + concepto(d.nota);
  return labels[d.tipo];
}
const describe = (d) =>
  d.apertura
    ? lineas(d.apertura).join(". ")
    : [
        titulo(d),
        d.cantidad && d.cantidad + " pollo" + (d.cantidad === 1 ? "" : "s"),
        !d.nota && d.sacos && d.sacos + " sacos",
        !d.nota && d.kg && fmt(d.kg) + " kilos en total",
        d.monto && money(d.monto) + " en total",
        d.tipo !== "gasto" && d.tipo !== "alimento" && d.nota,
      ]
        .filter(Boolean)
        .join(". ");
const date = (r) =>
  new Date(r.fecha).toLocaleString("es-VE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
let offered = false,
  initial,
  unknownCount = false;
function welcome() {
  guia({
    show,
    say,
    listen,
    close,
    owner: user.id,
    save: saveOpening,
    legacy:
      !localStorage.getItem("libro1:importado") &&
      JSON.parse(localStorage.getItem("libro1:local") || "[]").length,
  });
}
function countMessage() {
  return unknownCount
    ? "Falta el conteo inicial. Hay " + t.aves + " pollos anotados."
    : "Tienes " + t.aves + " pollos vivos.";
}
function render() {
  $("loading").hidden = true;
  $("access").hidden = !!user;
  $("ledger").hidden = !user;
  if (!user) {
    close();
    $("history").replaceChildren();
    return;
  }

  t = total(rows);
  initial = t.list.find((r) => r.datos.apertura)?.datos.apertura;
  unknownCount =
    initial?.[0] === null &&
    !t.list.some((r) => r.datos.tipo === "inicio" && !r.datos.apertura);
  $("aves").textContent = unknownCount && !t.comprados ? "—" : fmt(t.aves);
  $("aves").nextElementSibling.textContent = unknownCount
    ? "Pollos anotados"
    : "Pollos vivos";
  const partial = initial && [1, 3, 4].some((i) => initial[i] == null);
  $("initialNote").textContent = [
    unknownCount ? "Falta el conteo inicial." : "",
    partial ? "Los gastos incluyen solo los montos conocidos." : "",
    initial?.[2] ? "Alimento al inicio: " + valor(2, initial[2]) : "",
  ]
    .filter(Boolean)
    .join(" ");

  for (let k of ["ventas", "gastos"]) $(k).textContent = money(t[k]);
  $("net").textContent = money(t.ventas - t.gastos);
  if (unknownSpending()) {
    $("net").textContent = "—";
    $("gastos").textContent = "Sin dato";
  }
  const state = navigator.onLine ? status : "Sin conexión";
  $("status").dataset.state = state;
  $("status").innerHTML = html(
    (state === "Sin conexión" ? "@WifiOff " : "@Cloud ") + state,
  );
  $("history").innerHTML = t.list.length
    ? t.list
        .slice(0, more ? undefined : 4)
        .map((r, i) => {
          const d = r.datos;
          return (
            '<button class="row" data-index="' +
            i +
            '"><span>' +
            esc(titulo(d)) +
            "<small>" +
            date(r) +
            "</small></span><span>" +
            esc(
              d.apertura
                ? "Ver datos"
                : d.monto
                  ? (d.tipo === "venta" ? "+" : "−") + money(d.monto)
                  : d.cantidad + " aves",
            ) +
            "</span></button>"
          );
        })
        .join("") +
      (t.list.length > 4
        ? '<button id="more">' +
          (more ? "Ver menos" : "Ver todas") +
          "</button>"
        : "")
    : '<img src="/gallina.svg" alt=""><p>¿Empezamos tus cuentas?</p><button class="yellow" id="first">Empezar con voz</button>';
  if ($("more"))
    $("more").onclick = () => {
      more = !more;
      render();
    };
  if ($("first")) {
    if (rows.length) {
      $("first").textContent = "Anotar mis pollos";
      $("first").onclick = () => manual("inicio");
    } else $("first").onclick = welcome;
  }
  if (!offered && status === "Sincronizado") {
    offered = true;
    if (!rows.length && !modal.open) welcome();
  }
  document
    .querySelectorAll(".row")
    .forEach((b) => (b.onclick = () => detail(t.list[+b.dataset.index])));
}
function stop() {
  let old = rec;
  rec = null;
  old?.abort();
  window.speechSynthesis?.cancel();
}
function say(s) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(
    s.replace(/([0-9.]+)(?:,(\d{1,2}))? VES/g, (_, entero, decimal) => {
      const n = entero.replaceAll(".", "");
      const cents = Number((decimal || "").padEnd(2, "0"));
      return (
        n +
        (n === "1" ? " bolívar" : " bolívares") +
        (cents
          ? " con " + cents + (cents === 1 ? " céntimo" : " céntimos")
          : "")
      );
    }),
  );
  u.lang = "es-VE";
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
function show(title, content, speech) {
  stop();
  $("body").innerHTML = html("<h2>" + esc(title) + "</h2>" + content);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  if (speech) say(speech);
}
function close() {
  stop();
  modal.close();
}
$("close").onclick = close;
modal.oncancel = stop;
function message(title, msg) {
  show(
    title,
    "<p>" +
      esc(msg) +
      '</p><button id="again">@Volume2 Repetir</button><button class="yes" id="ok">Entendido</button>',
    msg,
  );
  $("again").onclick = () => say(msg);
  $("ok").onclick = close;
}
function unknownSpending() {
  return (
    initial &&
    [1, 3, 4].every((i) => initial[i] == null) &&
    !t.list.some((r) => r.datos.tipo !== "venta" && r.datos.monto != null)
  );
}
function summary() {
  if (unknownSpending())
    return (
      countMessage() +
      " Entraron " +
      money(t.ventas) +
      ". Todavía no conozco los gastos. " +
      (initial[2] ? "Alimento al inicio, " + valor(2, initial[2]) : "")
    );

  let net = t.ventas - t.gastos;
  return (
    countMessage() +
    " " +
    $("initialNote").textContent.replace("Falta el conteo inicial.", "") +
    " Has vendido " +
    t.vendidos +
    " y han muerto " +
    t.muertos +
    ". Entraron " +
    money(t.ventas) +
    " y anotaste gastos por " +
    money(t.gastos) +
    (initial?.[3] === null && !t.comida
      ? ". Falta el gasto en alimento. "
      : ", de los cuales " + money(t.comida) + " fueron en alimento. ") +
    (net >= 0
      ? "Entraron " + money(net) + " más de lo que gastaste."
      : "Gastaste " + money(-net) + " más de lo que entró.")
  );
}
function details() {
  const msg = summary();
  show(
    "Resumen total",
    "<p>" +
      esc(msg) +
      "</p>" +
      (t.comprados && initial?.[3] !== null && !unknownCount
        ? "<p>Compra de alimento por ave ingresada, en promedio: " +
          money(Math.round(t.comida / t.comprados)) +
          ".</p>"
        : "") +
      '<small>Incluye todo lo anotado. El dinero que entró menos lo que pagaste puede ser distinto de la ganancia. El alimento comprado puede quedar para después.</small><button id="read" class="yes">@Volume2 Escuchar</button>',
  );
  $("read").onclick = () => say(msg);
}
function detail(r) {
  const msg = describe(r.datos);
  show(
    r.datos.apertura ? "Cuentas iniciales" : "Anotación",
    "<small>" +
      date(r) +
      "</small><p>" +
      esc(msg) +
      (r.datos.nota && !msg.includes(r.datos.nota)
        ? '</p><p class="hint">' + esc(r.datos.nota)
        : "") +
      '</p><button id="undo">@Undo2 Anular anotación</button>',
    msg,
  );
  $("undo").onclick = () => confirmar({ anula: r.id }, msg);
}
function confirmar(d, msg = describe(d)) {
  const question =
    (d.anula ? "¿Anulo esta anotación? " : "¿Guardo esto? ") + msg;
  show(
    d.anula ? "¿Anular?" : "¿Está bien?",
    '<p class="hint">' +
      esc(msg) +
      '</p><button id="yes" class="yes">@Check ' +
      (d.anula ? "Sí, anular" : "Sí, guardar") +
      '</button><button id="cancel">@X Cancelar</button><button id="reply">@Mic Responder por voz</button><button id="repeat">@Volume2 Repetir</button>',
    question,
  );
  $("repeat").onclick = () => say(question);
  $("cancel").onclick = close;
  $("reply").onclick = () =>
    listen(
      (s) => {
        if (/^(si|correcto|guardar|guarda|esta bien|dale)$/.test(normal(s)))
          commit();
        else if (/^(no|cancelar|cancela)$/.test(normal(s))) {
          close();
          say("Cancelado");
        } else confirmar(d, msg);
      },
      () => confirmar(d, msg),
    );
  $("yes").onclick = commit;
  function commit() {
    const error = d.anula
      ? !t.list.some((r) => r.id === d.anula) ||
        total([...rows, { datos: d }]).aves < 0
        ? "Revisa primero las ventas y las bajas asociadas."
        : ""
      : validar(d, t);
    if (error) return message("Revisar", error);
    try {
      save(d);
    } catch {
      return message(
        "No se guardó",
        "Revisa el espacio disponible en el teléfono.",
      );
    }
    close();
    render();
    window.dispatchEvent(new Event("saved"));
    say(
      (d.anula ? "Anulado. " : "Guardado. ") + "Tienes " + t.aves + " pollos.",
    );
  }
}
function pedirTotal(d, aviso = "") {
  const pregunta = "¿Cuánto pagaste en total?";
  const msg = aviso + describe(d) + ". " + pregunta;
  show(
    "Falta el total",
    "<p>" +
      esc(msg) +
      '</p><button id="amount" class="yes">@Mic Decir el total</button><button id="cancel">Cancelar</button>',
    msg,
  );
  $("cancel").onclick = close;
  $("amount").onclick = () =>
    listen(
      (s) => {
        const n = normal(s)
          .replace(/^(?:pague|gaste|fueron|me costo) /, "")
          .replace(/ en total$/, "");
        if (!/^\d+(?:\.\d{1,2})?$/.test(n) || /[-$€]/.test(s))
          return pedirTotal(d, "Dime solo el total en bolívares. ");
        const listo = { ...d, monto: Math.round(Number(n) * 100) };
        const error = validar(listo, t);
        if (error) return pedirTotal(d, error + " ");
        confirmar(listo);
      },
      () => pedirTotal(d),
      pregunta,
    );
}
function processText(s) {
  const { d, error, consulta, undo, pendiente } = interpretar(s, t);
  if (undo) {
    let r = t.list[0];
    return r
      ? confirmar({ anula: r.id }, describe(r.datos))
      : message("Sin anotaciones", "No hay nada que anular.");
  }
  if (consulta) {
    let msg = summary();
    if (/hoy|ayer|semana|mes|gan/.test(consulta))
      msg = "Por ahora tengo los totales desde el inicio. " + msg;
    else if (/mur|muert/.test(consulta))
      msg = "Han muerto " + t.muertos + " pollos.";
    else if (
      /cuanto (?:me queda|queda|tengo).*?(?:comida|alimento)|cuant[oa] (?:comida|alimento)/.test(
        consulta,
      )
    )
      msg =
        "Todavía no llevo el consumo de alimento. " +
        (initial?.[2] ? "Al inicio había " + valor(2, initial[2]) + "." : "");
    else if (/comida|alimento/.test(consulta))
      msg =
        initial?.[3] === null && !t.comida
          ? "Falta el gasto en alimento."
          : "Anotaste " + money(t.comida) + " en alimento.";
    else if (/gast.* en (?!total\b)/.test(consulta))
      msg =
        "Puedes ver cada gasto en Mis anotaciones. Todavía no sumo por producto.";
    else if (/gast|invert/.test(consulta))
      msg = unknownSpending()
        ? "Falta anotar tus gastos."
        : "Anotaste gastos por " + money(t.gastos) + " en total.";
    else if (/vend|venta|recibi|entro|cobre/.test(consulta))
      msg =
        "Vendiste " +
        t.vendidos +
        " pollos por " +
        money(t.ventas) +
        " en total.";
    else if (/poll|aves/.test(consulta)) msg = countMessage();
    return message("Tus cuentas", msg);
  }
  const movimiento = d || pendiente;
  if (movimiento && ["gasto", "alimento"].includes(movimiento.tipo))
    movimiento.nota = s.slice(0, 120);
  if (pendiente) return pedirTotal(pendiente);
  if (error) return fallback(error, s);
  if (d.tipo === "compra")
    return confirmar(
      d,
      "Entendí que compraste " +
        d.cantidad +
        (d.cantidad === 1 ? " pollo" : " pollos") +
        " y pagaste " +
        money(d.monto) +
        " en total.",
    );
  if (d.tipo === "venta")
    return confirmar(
      d,
      "Entendí que vendiste " +
        d.cantidad +
        (d.cantidad === 1 ? " pollo" : " pollos") +
        (d.kg ? " de " + fmt(d.kg) + " kilos en total" : "") +
        " y recibiste " +
        money(d.monto) +
        " en total por la venta.",
    );
  confirmar(d);
}
function fallback(error, s = "") {
  show(
    "Vamos de nuevo",
    "<p>" +
      esc(error) +
      "</p>" +
      (s ? '<p class="hint">' + esc(s) + "</p>" : "") +
      '<button id="retry" class="yes">@Mic Volver a hablar</button><button id="write">@Pencil Anotar a mano</button>',
    error,
  );
  $("retry").onclick = () => listen();
  $("write").onclick = () => {
    manual();
    if (s) {
      $("phrase").value = s;
      $("phrase").focus();
    }
  };
}

const appleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let recognitionLanguage = "es-VE";
function listen(callback = processText, back, prompt) {
  const preference = localStorage.getItem("voz-local");
  const localMode = preference === "si";
  const Voice = window.SpeechRecognition || window.webkitSpeechRecognition;
  const question =
    prompt ||
    (back
      ? "Di sí o no."
      : "Por ejemplo, “compré veinte pollitos por veinte mil”.");
  const cancel = back || close;
  const errors = {
    silence:
      "No entró suficiente sonido por el micrófono. Acerca el teléfono y prueba de nuevo.",
    unclear:
      "Entró sonido, pero no distinguí las palabras. Habla un poco más despacio.",
    model:
      "No se pudo preparar la voz en este teléfono. Revisa la conexión y el espacio libre.",
    local: "No se pudo procesar el audio. Repite la frase o usa el teclado.",
    keyboard: "Toca el micrófono del teclado o escribe tu respuesta.",
    unavailable: "Este navegador no ofrece reconocimiento de voz.",
    "not-allowed":
      "El navegador no dio acceso a la voz. Revisa el permiso del micrófono.",
    "service-not-allowed": "El navegador bloqueó el servicio de voz.",
    "audio-capture":
      "El teléfono no pudo captar audio. Cierra otras aplicaciones que usen el micrófono.",
    "language-not-supported":
      "Este dictado no admite el idioma seleccionado. Prueba otra vez con otra variante de español.",
    "no-speech":
      "No se detectó voz. Espera a ver «Habla ahora» antes de responder.",
    network: "No se pudo conectar al servicio de voz. Revisa internet.",
    aborted: "Se interrumpió el dictado.",
    empty: "El teléfono no devolvió palabras. Prueba el micrófono del teclado.",
    early: "El micrófono aún no estaba listo. Espera a ver «Habla ahora».",
    start: "No se pudo iniciar el dictado. Prueba el micrófono del teclado.",
  };
  function retry() {
    listen(callback, back, prompt);
  }
  function recover(code, partial = "") {
    if (
      !partial &&
      [
        "empty",
        "language-not-supported",
        "service-not-allowed",
        "no-speech",
      ].includes(code)
    )
      recognitionLanguage = recognitionLanguage === "es-VE" ? "es-ES" : "es-VE";
    const msg = partial
      ? "Esto fue lo que alcancé a entender. Revisa la respuesta."
      : errors[code] || errors.empty;
    show(
      partial
        ? "¿Está bien?"
        : code === "keyboard"
          ? "Tu respuesta"
          : "Prueba otra vez",
      '<p role="status">' +
        msg +
        '</p><form id="dictation"><label>' +
        esc(question) +
        '<input id="dictated" type="text" maxlength="180" autocomplete="off" required placeholder="Toca aquí para dictar"></label>' +
        '<small>Puedes tocar el micrófono del teclado o escribir.</small><button class="yes">Continuar</button></form>' +
        '<button id="retry" class="yellow">@Mic Volver a hablar</button><button id="cancel">Volver</button>',
      code === "keyboard" ? null : msg,
    );
    $("dictated").value = partial;
    $("dictated").onfocus = () => window.speechSynthesis?.cancel();
    $("dictation").onsubmit = (e) => {
      e.preventDefault();
      const answer = $("dictated").value.trim();
      if (answer) callback(answer);
    };
    $("retry").onclick = retry;
    $("cancel").onclick = cancel;
  }
  function local() {
    show(
      "Abriendo el micrófono…",
      "<p>" +
        esc(question) +
        '</p><meter id="level" min="0" max="1" value="0" aria-label="Nivel de audio"></meter><p id="live" class="hint" aria-live="polite">Espera un momento…</p><button class="yes" id="finish" disabled>Terminé</button><button id="keyboard">@Pencil Dictar con el teclado</button><button id="cancel">Cancelar</button>',
    );
    const heading = $("body").querySelector("h2");
    const active = capturar(preparar(), {
      estado(label) {
        heading.textContent = label;
        $("finish").disabled = label !== "Hay sonido";
        if (label === "Habla ahora")
          $("live").textContent = "La barra se mueve cuando hay sonido.";
        if (label === "Hay sonido") $("live").textContent = "Reconociendo…";
      },
      nivel(v) {
        $("level").value = v;
      },
      texto(s) {
        $("live").textContent = s;
      },
      terminado(s) {
        rec = null;
        callback(s);
      },
      error(code, s) {
        rec = null;
        recover(code, s);
      },
    });
    if ($("level")) {
      rec = active;
      $("finish").onclick = active.finish;
      $("cancel").onclick = cancel;
      $("keyboard").onclick = () => {
        recover("keyboard");
        $("dictated").focus();
      };
    }
  }
  if (localMode) return local();

  if (!Voice) return recover("unavailable");
  const wasSpeaking =
    window.speechSynthesis?.speaking || window.speechSynthesis?.pending;
  show(
    "Preparando el micrófono…",
    "<p>" +
      esc(question) +
      '</p><p id="live" aria-live="polite" class="hint">Espera un momento…</p><button class="yes" id="finish" disabled>Terminé</button><button id="keyboard">@Pencil Dictar con el teclado</button><button id="cancel">Cancelar</button>',
  );
  let r;
  try {
    r = new Voice();
  } catch {
    return recover("start");
  }
  r.lang = recognitionLanguage;
  r.interimResults = true;
  r.continuous = false;
  let partial = "",
    finalText = "",
    problem = "",
    ready = false,
    ended = false,
    started = false,
    stopping = false;
  let startTimer, deadline, settle;
  // Los eventos de una escucha anterior pueden llegar después de cambiar de pregunta.
  const turn = { abort: () => release(true) };
  rec = turn;
  function release(abort) {
    clearTimeout(startTimer);
    clearTimeout(deadline);
    clearTimeout(settle);
    if (rec === turn) rec = null;
    if (abort && started && !ended) {
      try {
        r.abort();
      } catch {}
    }
  }
  function deliver() {
    if (rec !== turn) return;
    release(!ended);
    if (finalText) callback(finalText);
    else recover(problem || (ready ? "empty" : "early"), partial);
  }
  function after(ms) {
    clearTimeout(settle);
    settle = setTimeout(deliver, ms);
  }
  function finish() {
    if (rec !== turn || stopping || ended) return;
    stopping = true;
    $("finish").disabled = true;
    $("body").querySelector("h2").textContent = "Un momento…";
    // stop permite recibir la última frase. abort solo cancela o libera un turno bloqueado.
    after(1500);
    try {
      r.stop();
    } catch {
      after(450);
    }
  }
  function listening() {
    if (rec !== turn || ready || ended || stopping) return;
    ready = true;
    $("body").querySelector("h2").textContent = "Habla ahora";
    $("live").textContent = "Di tu respuesta. Aquí aparecerá el texto.";
    $("finish").disabled = false;
  }
  r.onstart = listening;
  r.onaudiostart = listening;
  $("cancel").onclick = cancel;
  $("finish").onclick = finish;
  $("keyboard").onclick = () => {
    release(true);
    recover("keyboard", partial);
    $("dictated").focus();
  };
  r.onresult = (e) => {
    if (rec !== turn) return;
    listening();
    const parts = Array.from(e.results);
    const text = parts
      .map((x) => x[0]?.transcript?.trim())
      .filter(Boolean)
      .join(" ");
    if (!text) return;
    partial = text;
    $("live").textContent = text;
    if (parts.every((x) => x.isFinal !== false)) {
      finalText = text;
      if (ended) after(160);
      else if (!stopping) after(900);
    }
  };
  r.onerror = (e) => {
    if (rec !== turn) return;
    problem = e.error;
    after(350);
  };
  r.onnomatch = () => r.onerror({ error: "empty" });
  r.onend = () => {
    if (rec !== turn) return;
    ended = true;
    clearTimeout(deadline);
    // Algunos navegadores terminan antes de entregar la transcripción.
    after(finalText ? 180 : 420);
  };
  function begin() {
    if (rec !== turn) return;
    started = true;
    deadline = setTimeout(() => {
      if (rec !== turn) return;
      if (!ready) {
        problem = "start";
        deliver();
      } else finish();
    }, 18000);
    try {
      r.start();
    } catch {
      problem = "start";
      release(false);
      recover(problem);
    }
  }
  // Permite que se apague la lectura de la pregunta antes de abrir el micrófono.
  if (wasSpeaking) startTimer = setTimeout(begin, 320);
  else begin();
}
function manual(tipo = t.comprados ? "venta" : "inicio") {
  show(
    "Anotar hoy",
    '<form id="form"><select aria-label="Tipo" id="tipo">' +
      Object.entries(labels)
        .filter(([k]) => k !== "inicio" || !t.comprados)
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (tipo === k ? "selected" : "") +
            ">" +
            v +
            "</option>",
        )
        .join("") +
      '</select><div id="fields"></div><button class="yes">Revisar</button></form><form id="text"><label>O escribe lo que dirías<input id="phrase" maxlength="180" required placeholder="Gasté 500 en malla"></label><button>Interpretar frase</button></form>',
  );
  function fields() {
    tipo = $("tipo").value;
    const field = (k, label, step = 1, optional = false) =>
      "<label>" +
      label +
      '<input type="number" inputmode="' +
      (step === 1 ? "numeric" : "decimal") +
      '" min="' +
      step +
      '" step="' +
      step +
      '" name="' +
      k +
      '" ' +
      (optional ? "" : "required") +
      "></label>";
    $("fields").innerHTML =
      (["inicio", "compra", "venta", "baja"].includes(tipo)
        ? field("cantidad", "¿Cuántos pollos?")
        : "") +
      (["venta", "alimento"].includes(tipo)
        ? field("kg", "Kilos en total (opcional)", 0.01, true)
        : "") +
      (!["inicio", "baja"].includes(tipo)
        ? field(
            "monto",
            tipo === "venta" ? "Total cobrado (VES)" : "Total pagado (VES)",
            0.01,
          )
        : "") +
      '<label>Nota (opcional)<input name="nota" maxlength="120"></label>';
  }
  fields();
  $("tipo").onchange = fields;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let d = { tipo };
    for (const [k, v] of new FormData(e.target))
      if (v)
        d[k] = k === "nota" ? v : k === "monto" ? Math.round(+v * 100) : +v;
    const err = validar(d, t);
    if (err) return fallback(err);
    confirmar(d);
  };
  $("text").onsubmit = (e) => {
    e.preventDefault();
    processText($("phrase").value);
  };
}
$("mic").onclick = () => listen();
$("manual").onclick = () => manual();
$("details").onclick = details;
$("hear").onclick = () => message("Tus cuentas", summary());
$("help").onclick = () => {
  const msg =
    "Toca y habla. Di una sola cosa cada vez. Escucha lo que entendí y toca guardar o cancelar.";
  show(
    "Cómo anotar",
    "<p>" +
      msg +
      '</p><p class="hint">Tengo 30 pollos.<br>Compré 20 pollitos por 20 mil.<br>Gasté 8 mil en comida.<br>Compré una jaula por cinco mil.<br>Vendí 3 pollos por 30 mil.<br>Se murieron dos pollos.<br>¿Cuántos pollos tengo?<br>Deshaz lo último.</p><small>Anota montos ya pagados en bolívares (VES). Con voz local, el audio se procesa en el teléfono. El dictado del navegador o del teclado puede usar servicios externos. La app no guarda grabaciones.</small><button id="try" class="yes">@Mic Hablar</button>',
    msg,
  );
  $("try").onclick = () => listen();
};
const version =
  document.querySelector('meta[name="app-version"]')?.content || "local";
async function actualizar() {
  const boton = $("update");
  const aviso = $("updateMsg");
  if (!navigator.onLine) {
    aviso.textContent = "Conéctate a internet para actualizar.";
    return;
  }
  boton.disabled = true;
  aviso.textContent = "Buscando actualizaciones…";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch("/version.json?t=" + Date.now(), {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) throw Error();
    const { version: nueva } = await res.json();
    if (!/^[a-f0-9]{7}$/.test(nueva)) throw Error();
    if (!modal.open || !boton.isConnected) return;
    navigator.serviceWorker
      ?.getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {});
    if (nueva === version) {
      aviso.textContent = "Ya tienes la última versión.";
      return;
    }
    aviso.textContent = "Actualizando la aplicación…";
    location.replace("/index.html?version=" + nueva);
  } catch {
    aviso.textContent =
      "No pude revisar la versión. Comprueba tu conexión e inténtalo otra vez.";
  } finally {
    clearTimeout(timer);
    boton.disabled = false;
  }
}

$("settings").onclick = $("status").onclick = () => {
  const legacy =
    !localStorage.getItem("libro1:importado") &&
    JSON.parse(localStorage.getItem("libro1:local") || "[]").length;
  show(
    "Mi cuenta",
    "<p>" +
      esc(user.email) +
      "</p><p>" +
      esc($("status").textContent) +
      "</p>" +
      '<button id="update">Actualizar aplicación</button><small id="updateMsg" role="status">Versión ' +
      esc(version) +
      "</small>" +
      (legacy
        ? '<button id="import">Copiar notas anteriores a esta cuenta</button>'
        : "") +
      '<button id="mode"></button><button id="download">Descargar respaldo</button><button id="logout">Cerrar sesión</button><p id="exitMsg" role="status"></p>',
  );
  $("update").onclick = actualizar;
  const enabled = localStorage.getItem("voz-local") === "si";
  $("mode").textContent = enabled
    ? "Usar voz del navegador"
    : "Activar voz en el teléfono (40 MB)";
  $("mode").onclick = () => {
    localStorage.setItem("voz-local", enabled ? "no" : "si");
    if (!enabled) preparar().catch(() => {});
    message(
      "Voz",
      enabled
        ? "Usarás el dictado del navegador."
        : "La voz se está preparando en este teléfono.",
    );
  };
  $("download").onclick = () => {
    const a = document.createElement("a");
    a.download = "mis-pollos.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ moneda: "VES", movimientos: rows })], {
        type: "application/json",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("logout").onclick = async () => {
    if (!navigator.onLine || status !== "Sincronizado") {
      $("exitMsg").textContent =
        "Conéctate y espera a que se sincronicen tus notas antes de salir.";
      return;
    }
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error)
      $("exitMsg").textContent =
        "No se pudo cerrar la sesión. Prueba otra vez.";
  };
  if (legacy)
    $("import").onclick = () => {
      if (
        confirm(
          "¿Copiar las notas anteriores de este teléfono a " +
            user.email +
            "? Comprueba que sea la cuenta correcta.",
        )
      ) {
        importLocal();
        render();
        close();
      }
    };
};
let signup = false;
function mode(create) {
  signup = create;
  $("guide").textContent = create
    ? "Crea un libro nuevo. Para compartir el de tu familia, inicia sesión con la misma cuenta."
    : "Entra una vez y tu cuenta quedará abierta en este dispositivo.";
  $("pass").autocomplete = create ? "new-password" : "current-password";
  $("pass").minLength = create ? 8 : 1;
  $("pass").placeholder = create ? "Mínimo 8 caracteres" : "";
  $("enter").textContent = create ? "Crear cuenta" : "Iniciar sesión";
  $("toggle").textContent = create ? "Ya tengo cuenta" : "Crear cuenta";
  $("feedback").textContent = "";
}
$("toggle").onclick = () => mode(!signup);
$("login").onsubmit = async (e) => {
  e.preventDefault();
  const feedback = $("feedback");
  if (!navigator.onLine) {
    feedback.textContent = "Necesitas internet para entrar por primera vez.";
    return;
  }
  $("enter").disabled = $("toggle").disabled = true;
  feedback.textContent = "Conectando…";
  try {
    const { data, error } = await db.auth[
      signup ? "signUp" : "signInWithPassword"
    ]({ email: $("email").value.trim(), password: $("pass").value });
    if (error) {
      feedback.textContent =
        error.code === "email_not_confirmed"
          ? "Confirma tu correo antes de entrar."
          : error.status === 429
            ? "Espera unos minutos y vuelve a intentar."
            : signup
              ? "No se pudo crear la cuenta. Revisa el correo y la contraseña."
              : "No se pudo entrar. Revisa tu correo, contraseña y conexión.";
    } else if (!data.session) {
      mode(false);
      $("pass").value = "";
      feedback.textContent =
        "Revisa tu correo para confirmar la cuenta. Después vuelve aquí e inicia sesión.";
    }
  } catch {
    feedback.textContent = "No se pudo conectar. Prueba otra vez.";
  } finally {
    $("enter").disabled = $("toggle").disabled = false;
  }
};
async function abrir() {
  const local = localStorage.getItem("voz-local");
  const needsChoice =
    appleMobile ||
    !(window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!local && needsChoice) {
    $("loading").hidden = true;
    $("voiceSetup").hidden = false;
    $("voiceInfo").textContent =
      "Prepara la voz en español para hablar con la app. La descarga inicial es de unos 40 MB. Si puedes, usa wifi.";
    await new Promise((resolve) => {
      const choose = $("useLocal"),
        skip = $("useBrowser");
      let finished = false;
      function done(value) {
        if (finished) return;
        finished = true;
        localStorage.setItem("voz-local", value);
        $("voiceSetup").hidden = true;
        $("loading").hidden = false;
        resolve();
      }
      skip.onclick = () => done("no");
      choose.onclick = async () => {
        choose.hidden = true;
        $("voiceProgress").hidden = false;
        $("voiceInfo").textContent = "Preparando la voz en español…";
        skip.textContent = "Continuar en segundo plano";
        skip.onclick = () => done("si");
        try {
          await preparar();
          done("si");
        } catch {
          if (finished) return;
          $("voiceProgress").hidden = true;
          $("voiceInfo").textContent =
            "No se pudo preparar la voz. Revisa tu conexión o continúa con el navegador.";
          choose.hidden = false;
          choose.textContent = "Reintentar";
          skip.textContent = "Usar el navegador";
          skip.onclick = () => done("no");
        }
      };
    });
  } else if (local === "si") {
    preparar().catch(() => {});
  }
  await start(render);
}
abrir().catch(() =>
  message("No hay acceso al libro", "Revisa el almacenamiento del navegador."),
);

if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});

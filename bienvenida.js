import { normal, fmt } from "./libro.js";

export const preguntas = [
  [
    "Pollos vivos",
    "¿Cuántos pollos tienes ahora?",
    "Tengo treinta y cinco pollos",
  ],
  [
    "Compra de pollitos",
    "¿Cuánto pagaste en total por los pollitos?",
    "Pagué cinco mil bolívares",
  ],
  [
    "Alimento guardado",
    "¿Cuánto alimento te queda, en sacos o kilos?",
    "Me quedan dos sacos y medio",
  ],
  [
    "Gasto en alimento",
    "¿Cuánto has pagado en total por el alimento?",
    "Gasté ocho mil en alimento",
  ],
  [
    "Otros gastos",
    "Aparte de pollitos y alimento, ¿cuánto más gastaste en total?",
    "Gasté mil en mallas",
  ],
];
export function respuesta(i, raw) {
  const a = normal(raw);
  if (
    /\b(no se|no lo se|no (me |lo |me lo )?(acuerdo|recuerdo|tengo claro|tengo idea)|ni idea|paso|siguiente|saltar|omitir)\b/.test(
      a,
    )
  )
    return null;
  const fail = () => {
    throw Error(
      i === 0
        ? "Dime solo cuántos pollos tienes."
        : i === 2
          ? "Dime una cantidad en sacos o kilos."
          : "Dime solo el total en bolívares.",
    );
  };
  if (
    /\b(menos|dolares?|dolar|usd|euros?|pesos?|cada|por kilo|por saco|millones?|millon|centimos?|coma|punto)\b/.test(
      a,
    ) ||
    /[-$€]/.test(raw)
  )
    fail();
  if (
    /^(no tengo( nada| ninguno| alimento| pollos)?|nada|ninguno|no gaste( nada)?|no pague( nada)?|no me queda( nada)?)$/.test(
      a,
    )
  )
    return i === 2 ? { valor: 0, unidad: "kg" } : 0;
  if (/\bno\b/.test(a)) fail();
  const mitad = /\bmedi[oa]\b/.test(a);
  const nums = a.match(/\d+(?:\.\d+)?/g) || [];
  if (mitad && i === 2 && !nums.length) nums.push("0");
  if (nums.length !== 1 || /\.\d{3}/.test(nums[0]) || (mitad && i !== 2))
    fail();
  let n = Number(nums[0]);
  if (!Number.isSafeInteger(Math.round(n * 100))) fail();
  const kg = /\b(kilos?|kilogramos?|kg|kgs)\b/.test(a),
    saco = /\b(sacos?|bultos?)\b/.test(a);
  if (i === 2) {
    if ((kg && saco) || (n > 0 && !kg && !saco) || (mitad && !kg && !saco))
      fail();
    if (mitad) n += 0.5;
    return { valor: n, unidad: saco ? "sacos" : "kg" };
  }
  if (
    kg ||
    saco ||
    (i === 0 && (!Number.isInteger(n) || /bol[ií]var|ves\b|bs\b/i.test(raw)))
  )
    fail();
  return i === 0 ? n : Math.round(n * 100);
}
export function valor(i, x) {
  if (x == null) return "Sin dato";
  if (i === 0) return fmt(Number(x)) + (x === 1 ? " pollo" : " pollos");
  if (i === 2)
    return (
      fmt(Number(x.valor)) +
      (x.unidad === "kg"
        ? x.valor === 1
          ? " kilo"
          : " kilos"
        : x.valor === 1
          ? " saco"
          : " sacos")
    );
  return fmt(x / 100) + " VES";
}
export function lineas(a) {
  return preguntas.map(([name], i) => name + ", " + valor(i, a[i]));
}
export function apertura(a) {
  const d = { tipo: "inicio", apertura: a.slice() };
  if (a[0] != null) d.cantidad = a[0];
  const pagos = [a[1], a[3], a[4]].filter((x) => x != null);
  if (pagos.length) d.monto = pagos.reduce((s, x) => s + x, 0);
  return d;
}

export function guia({ show, say, listen, close, save, owner, legacy }) {
  const $ = (id) => document.getElementById(id);
  const key = "bienvenida:" + owner;
  let a = JSON.parse(localStorage.getItem(key) || "[]");
  let editar = false;
  function empezar() {
    const msg =
      "Vamos a anotar lo que ya tienes. Si no recuerdas algo, puedes decir no sé.";
    show(
      "¡Bienvenido!",
      '<div class="campo bienvenida"><img src="/gallina.svg" alt=""></div><p>' +
        msg +
        "</p>" +
        (legacy
          ? '<p class="warn">Hay notas anteriores en este teléfono. Si ya anotaste tus pollos, recupéralas desde Mi cuenta antes de empezar.</p>'
          : "") +
        '<button class="yellow" id="begin">@Volume2 ' +
        (a.length ? "Continuar" : "Empezar") +
        '</button><button id="later">Más tarde</button>',
      msg,
    );
    $("begin").onclick = () =>
      a.length === preguntas.length ? revisar() : paso(a.length);
    $("later").onclick = close;
  }
  function paso(i, error = "") {
    const [nombre, q, ej] = preguntas[i];
    const msg =
      (error ? error + " " : "") +
      q +
      (i === 0
        ? " Toca el micrófono para responder. Si no lo sabes, di no sé."
        : "");
    show(
      "Paso " + (i + 1) + " de 5",
      '<progress max="5" value="' +
        (i + 1) +
        '"></progress><p class="question">' +
        q +
        '</p><p class="' +
        (error ? "warn" : "example") +
        '">' +
        (error || "«" + ej + "»") +
        "</p>" +
        '<button class="yellow" id="answer">@Mic Responder</button><button id="skip">No sé / No me acuerdo</button><button id="again">@Volume2 Repetir</button><button id="write">@Pencil Anotar a mano</button>' +
        (editar || i ? '<button id="prev">@Undo2 Volver</button>' : ""),
      msg,
    );
    function aceptar(x) {
      a[i] = x;
      localStorage.setItem(key, JSON.stringify(a));
      if (editar || i === 4) revisar();
      else paso(i + 1);
    }
    function parse(raw) {
      try {
        aceptar(respuesta(i, raw));
      } catch (e) {
        paso(i, e.message);
      }
    }
    $("answer").onclick = () =>
      listen(
        parse,
        () => paso(i),
        q,
        () => paso(i, "No pude escucharte. Puedes anotar a mano."),
      );
    $("skip").onclick = () => aceptar(null);
    $("again").onclick = () => say(q);
    if ($("prev")) $("prev").onclick = () => (editar ? revisar() : paso(i - 1));
    $("write").onclick = () => {
      show(
        nombre,
        '<form id="manualStart"><label>' +
          q +
          '<input id="amount" type="number" min="0" step="' +
          (i === 0 ? "1" : "0.01") +
          '" inputmode="' +
          (i === 0 ? "numeric" : "decimal") +
          '" required></label>' +
          (i === 2
            ? '<select id="unit" aria-label="Unidad"><option>sacos</option><option>kilos</option></select>'
            : i === 0
              ? ""
              : "<small>Bolívares (VES)</small>") +
          '<button class="yes">Continuar</button></form><button id="prev">Volver</button>',
      );
      $("amount").focus();
      $("manualStart").onsubmit = (e) => {
        e.preventDefault();
        parse($("amount").value + " " + ($("unit")?.value || ""));
      };
      $("prev").onclick = () => paso(i);
    };
  }
  function revisar(error = "") {
    editar = true;
    const msg = lineas(a).join(". ") + ". ¿Está bien?";
    show(
      "Así empezamos",
      (error ? '<p class="warn">' + error + "</p>" : "") +
        "<small>Toca un dato para corregirlo</small>" +
        preguntas
          .map(
            ([name], i) =>
              '<button class="dato" data-step="' +
              i +
              '"><span>' +
              name +
              "</span><b>" +
              valor(i, a[i]) +
              "</b> @Pencil</button>",
          )
          .join("") +
        '<button class="yes" id="saveStart">@Check Guardar</button><button id="voiceYes">@Mic Decir sí o no</button><button id="again">@Volume2 Repetir</button>',
      error || msg,
    );
    document
      .querySelectorAll(".dato")
      .forEach((b) => (b.onclick = () => paso(+b.dataset.step)));
    $("again").onclick = () => say(msg);
    $("voiceYes").onclick = () =>
      listen(
        (s) => {
          if (/^(si|correcto|guardar|esta bien|dale)$/.test(normal(s)))
            guardar();
          else revisar("No guardé nada. Toca el dato que quieras corregir.");
        },
        () => revisar(),
        "Di sí o no.",
        () => revisar("No te escuché. Puedes tocar Guardar."),
      );
    $("saveStart").onclick = guardar;
  }
  async function guardar() {
    if (!navigator.onLine)
      return revisar(
        "Guardé tus respuestas en este teléfono. Conéctate para terminar.",
      );
    show("Guardando…", "<p>Un momento, por favor.</p>");
    try {
      const ok = await save(apertura(a));
      localStorage.removeItem(key);
      close();
      say(
        ok
          ? "Listo. Tus cuentas iniciales están guardadas."
          : "Ya hay anotaciones. No repetí el registro.",
      );
    } catch {
      revisar("No se pudo confirmar. Revisa la conexión y vuelve a intentar.");
    }
  }
  empezar();
}

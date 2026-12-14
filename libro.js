import { corregirDictado } from "./diccionario.js";
export const labels = {
  inicio: "Conteo inicial",
  compra: "Compra de pollitos",
  venta: "Venta de pollos",
  alimento: "Alimento",
  gasto: "Otro gasto",
  baja: "Pollos muertos",
};
export const fmt = (n) =>
  n.toLocaleString("es-VE", { maximumFractionDigits: 2 });
export function total(rows) {
  const anulados = new Set(rows.map((r) => r.datos.anula).filter(Boolean));
  const list = rows
    .filter((r) => !r.datos.anula && !anulados.has(r.id))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  let aves = 0,
    ventas = 0,
    gastos = 0,
    comida = 0,
    muertos = 0,
    vendidos = 0,
    comprados = 0;
  for (const {
    datos: { tipo, cantidad = 0, monto = 0, apertura },
  } of list) {
    if (tipo === "venta") {
      ventas += monto;
      vendidos += cantidad;
      aves -= cantidad;
    } else if (tipo === "baja") {
      muertos += cantidad;
      aves -= cantidad;
    } else {
      gastos += monto;
      if (tipo === "alimento") comida += monto;
      if (tipo === "inicio") comida += apertura?.[3] ?? 0;
      if (tipo === "inicio" || tipo === "compra") {
        aves += cantidad;
        comprados += cantidad;
      }
    }
  }
  return { list, aves, ventas, gastos, comida, muertos, vendidos, comprados };
}
const valores = Object.fromEntries(
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve"
    .split(" ")
    .map((s, i) => [s, i]),
);
Object.assign(valores, {
  un: 1,
  una: 1,
  veintiun: 21,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
});
export function normal(raw) {
  const words =
    raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/(\d)[., ](?=\d{3}\b)/g, "$1")
      .replace(/(\d),(\d)/g, "$1.$2")
      .replace(/\b(bolivares?|bolivar|ves|bs)\b/g, " ")
      .replace(/(\d)kg/g, "$1 kg")
      .replace(/\bcada (uno|una)\b/g, "cada")
      .match(/\d+(?:\.\d+)?|[a-z]+/g) || [];
  let out = [],
    sum = 0,
    part = null;
  function flush() {
    if (part !== null || sum) out.push(sum + (part || 0));
    sum = 0;
    part = null;
  }
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    if (
      w === "y" &&
      part >= 30 &&
      part % 10 === 0 &&
      valores[words[i + 1]] < 10
    )
      continue;
    if (w === "mil") {
      sum += (part ?? 1) * 1000;
      part = null;
      continue;
    }
    let n = Object.hasOwn(valores, w) ? valores[w] : Number(w);
    if (!Number.isFinite(n)) {
      flush();
      out.push(w);
      continue;
    }
    if (
      part !== null &&
      !((part >= 100 && n < 100) || (part >= 30 && part % 10 === 0 && n < 10))
    )
      flush();
    part += n;
  }
  flush();
  return corregirDictado(out.join(" "));
}
export function validar(d, t) {
  if (!Object.hasOwn(labels, d.tipo)) return "No entendí la operación.";
  if (
    ["venta", "compra", "inicio", "baja"].includes(d.tipo) &&
    (!Number.isSafeInteger(d.cantidad) || d.cantidad < 1)
  )
    return "¿Cuántos pollos? Usa un número entero.";
  if (["venta", "baja"].includes(d.tipo) && d.cantidad > t.aves)
    return "Solo hay " + t.aves + " pollos anotados. Revisa el conteo.";
  if (d.tipo === "inicio" && t.comprados)
    return "Ya tienes un conteo. Anota una compra para agregar pollos.";
  if (
    !["inicio", "baja"].includes(d.tipo) &&
    (!Number.isSafeInteger(d.monto) || d.monto <= 0)
  )
    return "Falta el monto total.";
  if (d.kg != null && !(d.kg > 0 && Number.isFinite(d.kg)))
    return "Revisa el peso.";
}
// Separa el objeto del pago antes de interpretar las cantidades.
export function concepto(s) {
  const item = s
    .trim()
    .replace(
      /^(?:hoy[, ]+)?(?:yo )?(?:compr[eé]|compar[eé]|con ?pr[eé]|com pr[eé]|compramos|traje)\s+/i,
      "",
    )
    .replace(/^(?:hoy[, ]+)?(?:gast[eé]|pagu[eé])\s+.+?\s+(?:en|por)\s+/i, "")
    .split(
      /\s+(?:(?:y )?(?:gast[eé]|pagu[eé]|(?:me )?cost[oó]|(?:me )?costaron)|por(?: un total de)?|a)\s+/i,
    )[0]
    .replace(/[.,; ]+$/, "")
    .trim();
  return item.charAt(0).toUpperCase() + item.slice(1);
}

function compraHablada(a, t) {
  const compra = a.match(/^(?:hoy )?(?:yo )?(?:compre|compramos|traje) (.+)$/);
  const pago = a.match(
    /^(?:hoy )?(?:gaste|pague) (\d+(?:\.\d+)?) (?:en|por) (.+)$/,
  );
  if (!compra && !pago) return;
  const error = "Dime una compra a la vez y cuánto pagaste en total.";
  const objeto = compra?.[1].replace(
    /^(\d+ (?:pollos?|pollitos?|aves?)) (\d+)$/,
    "$1 por $2",
  );
  const partes = objeto?.match(
    /^(.+?) ((?:y )?(?:gaste|pague|(?:me )?costo|(?:me )?costaron)|por(?: 1 total de)?|a) (\d+(?:\.\d+)?)(?: (cada|el kilo|por kilo|en total))?$/,
  );
  const item = pago?.[2] ?? partes?.[1] ?? compra[1];
  const precio = pago?.[1] ?? partes?.[3];
  if (/\b(cada|por kilo|el kilo)\b/.test(item)) return { error };
  if (/\b(compre|gaste|pague|costo|costaron|traje)\b/.test(item))
    return { error };
  const directo = item.split(/\bpara\b/)[0].trim();
  const aves = directo.match(
    /^(\d+) (?:pollos?|pollitos?|aves?)(?: de engorde)?$/,
  );
  const alimento =
    /^(?:\d+(?:\.\d+)? )?(?:(?:kilos?|kg|kilogramos?|sacos?|bultos?) (?:de )?)?(?:alimentos?|comida|concentrado|maiz|pienso)\b/.test(
      directo,
    ) || /^\d+ sacos?$/.test(directo);
  if (/\by\b/.test(item)) return { error };
  if (/\b(?:pollos?|pollitos?|aves?)\b/.test(directo) && !aves && !alimento)
    return {
      error: "Si compraste pollitos, dime cuántos y cuánto pagaste en total.",
    };
  if (!precio && / \d+(?:\.\d+)?$/.test(item)) return { error };
  if (
    !/[a-z]/.test(item) ||
    /^(?:\d+(?:\.\d+)? )?(?:kilos?|kg|kilogramos?|metros?)(?: de)?$/.test(item)
  )
    return {
      error: "¿Qué compraste? Dime el producto y cuánto pagaste en total.",
    };
  const cantidad = directo.match(/^(\d+(?:\.\d+)?) /);
  if (
    (item.match(/\d+(?:\.\d+)?/g) || []).length > (cantidad ? 1 : 0) ||
    (cantidad && !Number(cantidad[1]))
  )
    return { error };
  const d = { tipo: aves ? "compra" : alimento ? "alimento" : "gasto" };
  if (aves) d.cantidad = Number(aves[1]);
  if (cantidad && /^(?:\d+(?:\.\d+)?) (?:kilos?|kg|kilogramos?)\b/.test(item))
    d.kg = Number(cantidad[1]);
  if (alimento && /^\d+ sacos?\b/.test(item)) d.sacos = Number(cantidad[1]);
  if (aves && !Number.isSafeInteger(d.cantidad)) return { error };
  if (!precio) return { error: "¿Cuánto pagaste en total?", pendiente: d };
  const factor = partes?.[4]?.endsWith("kilo")
    ? d.kg
    : partes?.[4] === "cada" || (partes?.[2] === "a" && !partes[4])
      ? Number(cantidad?.[1])
      : 1;
  if (!factor) return { error };
  d.monto = Math.round(Number(precio) * 100 * factor);
  const problem = validar(d, t);
  return problem ? { error: problem } : { d };
}

export function interpretar(s, t) {
  const a = normal(s),
    error = "No lo entendí. Di una sola operación con la cantidad y el total.";
  if (
    /\b(dolares|dolar|usd|euros?|pesos?|centimos?)\b/.test(a) ||
    /[$€]/.test(s)
  )
    return {
      error: "Anota solo en bolívares. Para céntimos, escribe el monto a mano.",
    };
  if (/^(deshaz|deshacer|borra|quita|anula)\b.*ultimo/.test(a))
    return { undo: true };
  if (
    /^(dime |quiero saber )?(cuant|como van|mis cuentas|resumen|que he)/.test(a)
  )
    return { consulta: a };
  if (
    /\b(no|fiad\w*|debe\w*|credito|ayer|anteayer|manana|millones?|menos|por cobrar|semana|mes|coma|medio|media)\b/.test(
      a,
    ) ||
    /^-|-\d/.test(s)
  )
    return {
      error:
        "Solo anoto operaciones de hoy, ya pagadas. Revisa los datos a mano.",
    };
  if (/\b(?:compare|conpre|con pre|com pre|ven di|bendi|vendy)\b/.test(a))
    return { error: "¿Qué compraste o vendiste? Dime la cantidad y el total." };
  const venta = /\b(vendi|venta|vendimos)\b/.test(a),
    baja = /murio|murieron|muert/.test(a),
    food = /alimento|comida|concentrado|sacos?/.test(a),
    pollo = /\b(?:pollos?|pollitos?|aves?)\b/.test(a);
  if (
    [venta, baja, food].filter(Boolean).length > 1 ||
    (venta && /compre|gaste/.test(a))
  )
    return { error };
  if (!venta && !baja) {
    const result = compraHablada(a, t);
    if (result) return result;
    if (/\b(?:compre|compramos|traje)\b/.test(a)) return { error };
  }
  let tipo = venta
    ? "venta"
    : baja
      ? "baja"
      : food
        ? "alimento"
        : /^(hoy )?(tengo|hay|empiezo con)/.test(a) && pollo
          ? "inicio"
          : /gast|pague/.test(a)
            ? "gasto"
            : null;
  if (!tipo || (food && !/compr|gast|pague|costo|costaron/.test(a)))
    return { error };
  const d = { tipo },
    nums = a.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
  if (tipo === "inicio" || baja) {
    if (nums.length !== 1) return { error };
    d.cantidad = nums[0];
  } else {
    if (venta) {
      if (!pollo) return { error };
      d.cantidad = nums.shift();
    }
    const kg = a.match(/(\d+(?:\.\d+)?) (?:kilos?|kg|kilogramos?)\b/);
    if (kg) {
      d.kg = Number(kg[1]);
      if (nums[0] !== d.kg) return { error };
      nums.shift();
    }
    if (food && /(\d+) sacos?/.test(a)) d.sacos = nums.shift();
    if (nums.length !== 1) return { error };
    let factor = 1;
    if (/cada| c u\b| a \d+(\.\d+)?$|el kilo|por kilo/.test(a)) {
      factor = /el kilo|por kilo/.test(a) ? d.kg : d.cantidad || d.sacos;
      if (!factor) return { error };
    }
    d.monto = Math.round(nums[0] * 100 * factor);
  }
  const problem = validar(d, t);
  return problem ? { error: problem } : { d };
}

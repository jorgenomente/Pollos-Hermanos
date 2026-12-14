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
  return out.join(" ");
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
  const venta = /\b(vendi|venta|vendimos)\b/.test(a),
    baja = /murio|murieron|muert/.test(a),
    food = /alimento|comida|concentrado|sacos?/.test(a),
    pollo = /poll|aves/.test(a);
  if (
    [venta, baja, food].filter(Boolean).length > 1 ||
    (venta && /compre|gaste/.test(a))
  )
    return { error };
  let tipo = venta
    ? "venta"
    : baja
      ? "baja"
      : food
        ? "alimento"
        : /^(hoy )?(tengo|hay|empiezo con)/.test(a) && pollo
          ? "inicio"
          : pollo && /compr|traje/.test(a)
            ? "compra"
            : /gast|pague|compr/.test(a)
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
    if (venta || tipo === "compra") {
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

import test from "node:test";
import assert from "node:assert/strict";
import { interpretar, total } from "../libro.js";
const casos = [
  [
    "Hoy compré veinte pollitos y gasté veinte mil",
    { tipo: "compra", cantidad: 20, monto: 2000000 },
  ],
  [
    "Hoy vendí tres pollos de 15 kilos y recibí 30 mil",
    { tipo: "venta", cantidad: 3, kg: 15, monto: 3000000 },
  ],
  [
    "compré las mallas de las jaulas y me costó 8 mil",
    { tipo: "gasto", monto: 800000 },
  ],
  ["hoy se me murieron dos pollos", { tipo: "baja", cantidad: 2 }],
  [
    "compré dos sacos de alimento a quince mil cada uno",
    { tipo: "alimento", sacos: 2, monto: 3000000 },
  ],
  [
    "compré veinticinco pollitos a mil quinientos cada uno",
    { tipo: "compra", cantidad: 25, monto: 3750000 },
  ],
  [
    "vendí 2 pollos de 4,5 kg a 2.000 el kilo",
    { tipo: "venta", cantidad: 2, kg: 4.5, monto: 900000 },
  ],
  ["tengo treinta y dos pollos", { tipo: "inicio", cantidad: 32 }],
];
for (const [s, d] of casos)
  test(s, () => assert.deepEqual(interpretar(s, { aves: 30 }), { d }));
for (const s of [
  "Vendí 6 pollos por 10",
  "no vendí dos pollos por mil",
  "ayer compré 2 pollos por 20",
  "vendí 2 pollos fiados por 50",
  "compré 20 pollitos",
  "se murieron 2 y vendí 3 pollos por 100",
])
  test("Rechaza " + s, () => assert.ok(interpretar(s, { aves: 4 }).error));
test("conteo y anulación", () => {
  const rows = casos
    .slice(0, 5)
    .map(([, datos], id) => ({ id: String(id), fecha: String(id), datos }));
  let t = total(rows);
  assert.equal(t.aves, 15);
  assert.equal(t.ventas - t.gastos, -2800000);
  assert.equal(total([...rows, { datos: { anula: "1" } }]).aves, 18);
});
test("bolívares por unidad y decimales", () => {
  assert.equal(
    interpretar("compré 2 pollitos a 12,5 bolívares", {}).d.monto,
    2500,
  );
  assert.equal(
    interpretar("Gasté 2.500,75 VES en alimento", {}).d.monto,
    250075,
  );
  assert.ok(interpretar("gasté 20 dólares en alimento", {}).error);
});

test("El producto determina qué se suma y el precio se cuenta una sola vez", () => {
  const frases = [
    "Compré 30 pollos por diez mil",
    "Compré una jaula para los pollos por cinco mil",
    "Hoy compré unos tornillos para la jaula y gasté 3.500 bolívares",
    "Compré 20 kilos de alimento por 2 mil",
    "Gasté 500 en dos cartones para los pollitos",
    "Vendí tres pollos y recibí 6000",
  ];
  const rows = frases.map((s, i) => ({
    id: String(i),
    fecha: String(i),
    datos: interpretar(s, { aves: 30 }).d,
  }));
  const t = total(rows);
  assert.equal(t.gastos, 2100000);
  assert.equal(t.ventas, 600000);
  assert.equal(t.aves, 27);
  assert.equal(t.comida, 200000);
  assert.equal(rows[3].datos.kg, 20);
});
test("No usa cantidades como dinero ni modifica el conteo sin precio", () => {
  for (const [frase, tipo] of [
    ["compré 30 pollitos", "compra"],
    ["compré veinte kilos de alimento", "alimento"],
    ["compré 25 tornillos para los pollos", "gasto"],
    ["compré una jaula", "gasto"],
  ]) {
    const r = interpretar(frase, {});
    assert.equal(r.d, undefined);
    assert.equal(r.pendiente.tipo, tipo);
  }
  for (const frase of [
    "compré 20 kilos de",
    "compré una jaula y dos pollos por 500",
    "compré pollitos por mil",
  ])
    assert.ok(interpretar(frase, {}).error);
});

test("Venta con error de dictado en pollos", () => {
  const frase = "hoy vendí treinta apoyos y gane doscientos mil bolívares";
  assert.deepEqual(interpretar(frase, { aves: 30 }).d, {
    tipo: "venta",
    cantidad: 30,
    monto: 20000000,
  });
  assert.ok(interpretar(frase, { aves: 29 }).error);
  assert.ok(interpretar("vendí apoyos de madera por mil", { aves: 30 }).error);
  assert.ok(interpretar("vendí 30 apoyos", { aves: 30 }).error);
});

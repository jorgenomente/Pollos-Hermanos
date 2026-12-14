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

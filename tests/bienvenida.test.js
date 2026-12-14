import test from "node:test";
import assert from "node:assert/strict";
import { respuesta, apertura, valor } from "../bienvenida.js";
import { total } from "../libro.js";
for (const x of [
  "no sé",
  "no lo sé",
  "no me acuerdo",
  "ni idea",
  "no recuerdo",
  "no me acuerdo cuánto pagué",
])
  test(x, () => {
    for (let i = 0; i < 5; i++) assert.equal(respuesta(i, x), null);
  });
test("Comida en sacos o kilos", () => {
  assert.equal(valor(2, respuesta(2, "tengo dos sacos y medio")), "2,5 sacos");
  assert.equal(valor(2, respuesta(2, "medio saco")), "0,5 sacos");
  assert.equal(valor(2, respuesta(2, "quedan 40 kilos")), "40 kilos");
  assert.equal(valor(2, respuesta(2, "ninguno")), "0 kilos");
});
test("Rechazar valores ambiguos", () => {
  for (const [i, x] of [
    [0, "3,5"],
    [0, "menos dos"],
    [2, "tres"],
    [1, "30 dólares"],
    [1, "a dos mil cada uno"],
    [2, "dos sacos de veinte kilos"],
    [1, "no"],
  ])
    assert.throws(() => respuesta(i, x));
});
test("Solo cuenta inventario y pagos una vez", () => {
  const d = apertura(
    [
      "35 pollos",
      "cinco mil",
      "2 sacos",
      "ocho mil",
      "gasté quinientos en mallas",
    ].map((x, i) => respuesta(i, x)),
  );
  const t = total([{ datos: d }]);
  assert.equal(t.aves, 35);
  assert.equal(t.comida, 800000);
  assert.equal(t.gastos, 1350000);
});
test("Distingue cero de un dato desconocido", () => {
  const d = apertura([null, null, null, null, null]);
  assert.equal(d.monto, undefined);
  assert.equal(d.cantidad, undefined);
  assert.equal(valor(1, null), "Sin dato");
  assert.equal(valor(1, 0), "0 VES");
});
test("Conteo hablado con repetición", () => {
  for (const phrase of [
    "42",
    "cuarenta y dos",
    "tengo 42 pollos",
    "tengo cuarenta y dos pollos",
    "42, tengo 42 pollos",
  ])
    assert.equal(respuesta(0, phrase), 42);
  assert.throws(() => respuesta(0, "42, tengo 43 pollos"));
  assert.throws(() => respuesta(0, "42 pollos y 42 pollitos"));
});

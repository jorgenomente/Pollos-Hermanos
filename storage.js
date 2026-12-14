import { createClient } from "@supabase/supabase-js";
export const db = createClient(
  "https://eegbolarsdcazwtrrhbd.supabase.co",
  "sb_publishable_ctZaEpGqKzesy-2lujgsKg_T0dGOHgN",
);
export let user = null,
  rows = [],
  status = "Solo en este dispositivo";
let syncing = false;
const key = () => "libro1:" + (user?.id || "local");
const read = () => JSON.parse(localStorage.getItem(key()) || "[]");
function merge(items) {
  const map = new Map([...read(), ...items].map((r) => [r.id, r]));
  const all = [...map.values()];
  localStorage.setItem(key(), JSON.stringify(all));
  rows = all;
}
export function save(datos) {
  merge([{ id: crypto.randomUUID(), fecha: new Date().toISOString(), datos }]);
  if (user) status = "Pendiente de sincronizar";
}
export async function start(render) {
  user = (await db.auth.getSession()).data.session?.user;
  rows = read();
  if (user) status = "Sincronizando…";
  render();
  window.addEventListener("storage", (e) => {
    if (e.key === key()) {
      rows = read();
      render();
    }
  });
  db.auth.onAuthStateChange((_, session) => {
    if ((session?.user.id || null) !== (user?.id || null)) location.reload();
  });
  async function sync() {
    if (!user || syncing || document.hidden) return;
    syncing = true;
    try {
      const remote = [];
      for (let i = 0; ; i += 500) {
        const { data, error } = await db
          .from("movimientos")
          .select("fecha,id,datos")
          .order("id")
          .range(i, i + 499);
        if (error) throw error;
        remote.push(...data);
        if (data.length < 500) break;
      }
      const ids = new Set(remote.map((r) => r.id));
      merge(remote);
      const missing = rows.filter((r) => !ids.has(r.id));
      if (missing.length) {
        const { error } = await db.from("movimientos").upsert(
          missing.map((r) => ({ ...r, usuario: user.id })),
          { ignoreDuplicates: true, onConflict: "usuario,id" },
        );
        if (error) throw error;
        missing.forEach((r) => ids.add(r.id));
      }
      status = rows.every((r) => ids.has(r.id))
        ? "Cuentas sincronizadas"
        : "Pendiente de sincronizar";
    } catch {
      status = "Sin sincronizar · Revisar conexión";
    } finally {
      syncing = false;
      render();
    }
  }
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("saved", sync);
  setInterval(sync, 120000);
  sync();
}
export function importLocal() {
  merge(JSON.parse(localStorage.getItem("libro1:local") || "[]"));
  window.dispatchEvent(new Event("saved"));
}

import { createClient } from "@supabase/supabase-js";
export const db = createClient(
  "https://eegbolarsdcazwtrrhbd.supabase.co",
  "sb_publishable_ctZaEpGqKzesy-2lujgsKg_T0dGOHgN",
);
export let user = null,
  rows = [],
  status = "Sincronizando…";
let syncing = false,
  pending = false,
  lastCount = -1;
function key() {
  if (!user) throw Error("Falta iniciar sesión");
  return "libro1:" + user.id;
}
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
  db.auth.onAuthStateChange((event, session) => {
    if (
      event === "INITIAL_SESSION" ||
      (session?.user.id ?? null) === (user?.id ?? null)
    )
      return;
    user = null;
    rows = [];
    render();
    location.reload();
  });
  if (!user) {
    render();
    return;
  }
  const owner = user.id;
  rows = read();
  render();
  window.addEventListener("storage", (e) => {
    if (user && e.key === key()) {
      rows = read();
      status = "Pendiente de sincronizar";
      render();
      void sync();
    }
  });
  window.addEventListener("offline", () => {
    status = "Sin conexión";
    render();
  });
  async function sync(checkOnly = false) {
    if (!user || document.hidden || !navigator.onLine) return;
    if (status === "Sin conexión") {
      status = "Sincronizando…";
      render();
    }
    if (syncing) {
      if (checkOnly !== true) pending = true;
      return;
    }

    const previousStatus = status,
      previousRows = rows;
    syncing = true;
    try {
      if (
        checkOnly === true &&
        rows.length === lastCount &&
        status === "Sincronizado"
      ) {
        const { count, error } = await db
          .from("movimientos")
          .select("id", { count: "exact", head: true });
        if (error) throw error;
        if (count === lastCount) return;
      }
      const remote = [];
      for (let i = 0; ; i += 500) {
        const { data, error } = await db
          .from("movimientos")
          .select("fecha,id,datos")
          .eq("usuario", owner)
          .order("id")
          .range(i, i + 499);
        if (error) throw error;
        remote.push(...data);
        if (data.length < 500) break;
      }
      const ids = new Set(remote.map((r) => r.id));
      if (user?.id !== owner) return;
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
      lastCount = ids.size;
      status = rows.every((r) => ids.has(r.id))
        ? "Sincronizado"
        : "Pendiente de sincronizar";
    } catch {
      status = navigator.onLine ? "Pendiente de sincronizar" : "Sin conexión";
    } finally {
      syncing = false;
      if (previousStatus !== status || previousRows !== rows) render();
      if (pending) {
        pending = false;
        void sync();
      }
    }
  }
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("saved", sync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void sync();
  });
  setInterval(() => sync(true), 15000);
  sync();
}
export function importLocal() {
  merge(JSON.parse(localStorage.getItem("libro1:local") || "[]"));
  status = "Pendiente de sincronizar";
  localStorage.setItem("libro1:importado", user.id);
  window.dispatchEvent(new Event("saved"));
}

// Una sola apertura por cuenta, incluso si dos teléfonos confirman a la vez.
export async function saveOpening(datos) {
  const usuario = user.id;
  const { data, error } = await db
    .from("movimientos")
    .select("id")
    .eq("usuario", usuario)
    .limit(1);
  if (error || usuario !== user?.id) throw Error("No se pudo revisar el libro");
  if (data.length || read().length) {
    window.dispatchEvent(new Event("saved"));
    return false;
  }
  const row = { id: usuario, fecha: new Date().toISOString(), datos };
  const result = await db.from("movimientos").insert({ ...row, usuario });
  if (result.error && result.error.code !== "23505") throw result.error;
  if (user?.id !== usuario) throw Error("Cambió la sesión");
  if (!result.error) merge([row]);
  window.dispatchEvent(new Event("saved"));
  return !result.error;
}

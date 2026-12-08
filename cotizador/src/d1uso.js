// ============================================================================
// Medidor de lecturas de D1: cuenta las filas leídas (meta.rows_read) por consulta
// y por tarea, para saber qué se come el cupo diario (5 millones de filas en el plan gratis).
// Se ve en /panel/p/api/d1uso. No cambia ninguna consulta: solo envuelve env.DB.
// ============================================================================
// El cupo de D1 se reinicia a medianoche UTC (21:00 en Argentina)
const diaUTC = () => new Date().toISOString().slice(0, 10);
// Freno: pasado este número de filas leídas en el día (UTC), las tareas automáticas no corren
// y queda cupo para el lector (mensajes que entran), Klosery y el panel. El cupo gratis es 5.000.000.
export const FRENO_D1 = 3500000;
export async function leidasHoy(db) {
  try { return (await db.prepare("SELECT filas FROM d1_total WHERE dia=?").bind(diaUTC()).first())?.filas || 0; } catch { return 0; }
}
const firma = (sql) => String(sql).replace(/\s+/g, " ").replace(/'[^']*'/g, "?").trim().slice(0, 140);

export function medirD1(db, tarea) {
  if (!db || db.__medido) return { db, volcar: async () => {}, set tarea(v) {} };
  let actual = tarea;
  const acc = new Map();   // firma -> [filas, veces]
  const sumar = (sql, meta) => {
    const f = actual + "\u0001" + firma(sql), r = acc.get(f) || [0, 0];
    r[0] += +(meta?.rows_read || 0); r[1]++; acc.set(f, r);
  };
  const envolver = (st, sql) => ({
    __st: st, __sql: sql,
    bind: (...a) => envolver(st.bind(...a), sql),
    all: async () => { const r = await st.all(); sumar(sql, r?.meta); return r; },
    run: async () => { const r = await st.run(); sumar(sql, r?.meta); return r; },
    raw: async (o) => st.raw(o),
    first: async (col) => {
      const r = await st.all(); sumar(sql, r?.meta);
      const fila = r?.results?.[0] ?? null;
      return col == null ? fila : fila ? fila[col] ?? null : null;
    },
  });
  const medido = {
    __medido: true,
    prepare: (sql) => envolver(db.prepare(sql), sql),
    batch: async (ops) => {
      const res = await db.batch(ops.map((o) => o.__st || o));
      (Array.isArray(res) ? res : []).forEach((r, i) => sumar(ops[i]?.__sql || "batch", r?.meta));
      return res;
    },
    exec: (q) => db.exec(q),
    dump: () => db.dump?.(),
  };
  const volcar = async () => {
    if (!acc.size) return;
    const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const filas = [...acc.entries()].filter(([, [n]]) => n > 0);
    acc.clear();
    if (!filas.length) return;
    try {
      await db.prepare("CREATE TABLE IF NOT EXISTS d1_uso (dia TEXT, tarea TEXT, sql TEXT, filas INTEGER, veces INTEGER, PRIMARY KEY (dia, tarea, sql))").run();
      const ops = filas.map(([k, [n, v]]) => { const [t, sql] = k.split("\u0001"); return db.prepare("INSERT INTO d1_uso (dia, tarea, sql, filas, veces) VALUES (?,?,?,?,?) ON CONFLICT(dia, tarea, sql) DO UPDATE SET filas=filas+excluded.filas, veces=veces+excluded.veces").bind(dia, t, sql, n, v); });
      for (let i = 0; i < ops.length; i += 50) await db.batch(ops.slice(i, i + 50));
      const tot = filas.reduce((a, [, [n]]) => a + n, 0);
      await db.prepare("CREATE TABLE IF NOT EXISTS d1_total (dia TEXT PRIMARY KEY, filas INTEGER)").run();
      await db.prepare("INSERT INTO d1_total (dia, filas) VALUES (?,?) ON CONFLICT(dia) DO UPDATE SET filas=filas+excluded.filas").bind(diaUTC(), tot).run();
    } catch (e) { console.log("d1uso", e?.message || e); }
  };
  return { db: medido, volcar, get tarea() { return actual; }, set tarea(v) { actual = v; } };
}

export async function informeD1(db, dia) {
  dia = dia || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const q = async (s, ...b) => (await db.prepare(s).bind(...b).all()).results || [];
  const [total, hoyUTC, tareas, consultas] = await Promise.all([
    q("SELECT SUM(filas) filas FROM d1_uso WHERE dia=?", dia),
    q("SELECT filas FROM d1_total WHERE dia=?", diaUTC()),
    q("SELECT tarea, SUM(filas) filas, SUM(veces) veces FROM d1_uso WHERE dia=? GROUP BY tarea ORDER BY 2 DESC", dia),
    q("SELECT tarea, sql, filas, veces FROM d1_uso WHERE dia=? ORDER BY filas DESC LIMIT 40", dia),
  ]);
  return { dia, total: total[0]?.filas || 0, hoy_utc: hoyUTC[0]?.filas || 0, freno: FRENO_D1, cupo: 5000000, tareas, consultas };
}

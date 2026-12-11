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
// Lo mismo para escrituras: el cupo gratis es 100.000 filas escritas por día. El 10/12/2026 se pasó a media mañana y D1
// rechazó toda escritura hasta las 21:00 AR (el login del panel tiraba error 1101). Pasadas estas, las tareas automáticas esperan.
export const FRENO_ESCR = 80000;
export async function leidasHoy(db) {
  try { return (await db.prepare("SELECT filas FROM d1_total WHERE dia=?").bind(diaUTC()).first())?.filas || 0; } catch { return 0; }
}
export async function escritasHoy(db) {
  try { return (await db.prepare("SELECT escritas FROM d1_total WHERE dia=?").bind(diaUTC()).first())?.escritas || 0; } catch { return 0; }
}
// El medidor mismo gastaba escrituras: guardaba una fila por consulta distinta después de CADA corrida del cron (1 por minuto)
// y de CADA pedido web. Ahora acumula en memoria (por isolate) y guarda como mucho cada 15 minutos, solo lo que más pesa.
const GLOBAL = new Map();   // tarea \u0001 firma -> [leídas, veces, escritas]
let ultimoVolcado = Date.now(), volcando = false;
const CADA = 15 * 60e3, MAX_FIRMAS = 40;
const firma = (sql) => String(sql).replace(/\s+/g, " ").replace(/'[^']*'/g, "?").trim().slice(0, 140);

export function medirD1(db, tarea) {
  if (!db || db.__medido) return { db, volcar: async () => {}, set tarea(v) {} };
  let actual = tarea;
  const acc = GLOBAL;
  const sumar = (sql, meta) => {
    const f = actual + "\u0001" + firma(sql), r = acc.get(f) || [0, 0, 0];
    r[0] += +(meta?.rows_read || 0); r[1]++; r[2] += +(meta?.rows_written || 0); acc.set(f, r);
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
  const volcar = async (forzar = false) => {
    if (!acc.size || volcando || (!forzar && Date.now() - ultimoVolcado < CADA)) return;
    volcando = true; ultimoVolcado = Date.now();
    const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const todas = [...acc.entries()].filter(([, [n, , w]]) => n > 0 || w > 0);
    acc.clear();
    try {
      if (!todas.length) return;
      const tot = todas.reduce((a, [, [n]]) => a + n, 0), totW = todas.reduce((a, [, [, , w]]) => a + w, 0);
      // Solo las firmas que más pesan; el resto se suma en una fila "(resto)" por tarea
      const orden = todas.sort((a, b) => b[1][0] + b[1][2] * 50 - (a[1][0] + a[1][2] * 50)), top = orden.slice(0, MAX_FIRMAS), resto = new Map();
      for (const [k, r] of orden.slice(MAX_FIRMAS)) { const t = k.split("\u0001")[0] + "\u0001(resto)", x = resto.get(t) || [0, 0, 0]; x[0] += r[0]; x[1] += r[1]; x[2] += r[2]; resto.set(t, x); }
      await db.prepare("CREATE TABLE IF NOT EXISTS d1_uso (dia TEXT, tarea TEXT, sql TEXT, filas INTEGER, veces INTEGER, PRIMARY KEY (dia, tarea, sql))").run();
      await db.prepare("ALTER TABLE d1_uso ADD COLUMN escritas INTEGER DEFAULT 0").run().catch(() => {});
      const ops = [...top, ...resto].map(([k, [n, v, w]]) => { const [t, sql] = k.split("\u0001"); return db.prepare("INSERT INTO d1_uso (dia, tarea, sql, filas, veces, escritas) VALUES (?,?,?,?,?,?) ON CONFLICT(dia, tarea, sql) DO UPDATE SET filas=filas+excluded.filas, veces=veces+excluded.veces, escritas=COALESCE(escritas,0)+excluded.escritas").bind(dia, t, sql, n, v, w); });
      await db.prepare("CREATE TABLE IF NOT EXISTS d1_total (dia TEXT PRIMARY KEY, filas INTEGER)").run();
      await db.prepare("ALTER TABLE d1_total ADD COLUMN escritas INTEGER DEFAULT 0").run().catch(() => {});
      ops.push(db.prepare("INSERT INTO d1_total (dia, filas, escritas) VALUES (?,?,?) ON CONFLICT(dia) DO UPDATE SET filas=filas+excluded.filas, escritas=COALESCE(escritas,0)+excluded.escritas").bind(diaUTC(), tot, totW + ops.length * 2));
      for (let i = 0; i < ops.length; i += 50) await db.batch(ops.slice(i, i + 50));
    } catch (e) { console.log("d1uso", e?.message || e); }
    finally { volcando = false; }
  };
  return { db: medido, volcar, get tarea() { return actual; }, set tarea(v) { actual = v; } };
}

export async function informeD1(db, dia) {
  dia = dia || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const q = async (s, ...b) => (await db.prepare(s).bind(...b).all()).results || [];
  const [total, hoyUTC, tareas, consultas] = await Promise.all([
    q("SELECT SUM(filas) filas FROM d1_uso WHERE dia=?", dia),
    q("SELECT filas FROM d1_total WHERE dia=?", diaUTC()),
    q("SELECT tarea, SUM(filas) filas, SUM(veces) veces, SUM(COALESCE(escritas,0)) escritas FROM d1_uso WHERE dia=? GROUP BY tarea ORDER BY 2 DESC", dia).catch(() => q("SELECT tarea, SUM(filas) filas, SUM(veces) veces FROM d1_uso WHERE dia=? GROUP BY tarea ORDER BY 2 DESC", dia)),
    q("SELECT tarea, sql, filas, veces, COALESCE(escritas,0) escritas FROM d1_uso WHERE dia=? ORDER BY filas DESC LIMIT 40", dia).catch(() => q("SELECT tarea, sql, filas, veces FROM d1_uso WHERE dia=? ORDER BY filas DESC LIMIT 40", dia)),
  ]);
  const escr = await q("SELECT tarea, sql, escritas, veces FROM d1_uso WHERE dia=? AND COALESCE(escritas,0)>0 ORDER BY escritas DESC LIMIT 30", dia).catch(() => []);
  const escHoy = await q("SELECT escritas FROM d1_total WHERE dia=?", diaUTC()).catch(() => []);
  return { dia, total: total[0]?.filas || 0, hoy_utc: hoyUTC[0]?.filas || 0, freno: FRENO_D1, cupo: 5000000, escritas_hoy_utc: escHoy[0]?.escritas || 0, freno_escrituras: FRENO_ESCR, cupo_escrituras: 100000, tareas, consultas, mas_escriben: escr };
}

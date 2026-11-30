// Descarga las actividades de Garmin Connect (API personal oficial) y escribe
// src/data/training.json, agregado por día, con el formato de docs/deportista.md.
//
// Uso:
//   npm run datos:garmin                      últimos 14 días (lo que hace el job semanal)
//   npm run datos:garmin -- --desde 2020-01-01   carga completa desde esa fecha
//
// Necesita la variable GARMIN_API_KEY (en local, en el archivo .env, que no se sube a git).
//
// Privacidad: solo se guardan totales por día y la familia de actividad. Nunca el nombre,
// la hora, la ubicación ni los ids de Garmin. Los logs de Actions son públicos en un
// repositorio público, así que el script solo imprime recuentos, nunca la clave ni el token.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const BASE = process.env.GARMIN_API_BASE_URL ?? "https://personal.connectapi.garmin.com";
const RUTA_TOKEN = "/personalapitoken-service/personal-api/personal-api-key/token";
const RUTA_TIPOS = "/activity-service/activity/activityTypes/simple";
const RUTA_BUSQUEDA = "/activitylist-service/activities/search/activities";
const SALIDA = "src/data/training.json";
const INICIO_HISTORICO = "2020-01-01";
const DIAS_DIARIO = 14;
const POR_PAGINA = 100;
const PAUSA_MS = 1500; // Garmin no publica sus límites: se espacian las llamadas.

type Familia = "Ciclismo" | "Carrera" | "Natación" | "Fuerza" | "Caminar" | "Otros";
interface Dia {
  hours: number;
  km: number;
  elevation: number;
  types: Familia[];
}
interface Datos {
  updated: string;
  source?: string;
  days: Record<string, Dia>;
}

// Solo los campos que se usan de SummarizedActivityDTO (OpenAPI de la API personal).
interface Actividad {
  activityId?: number | null;
  startTimeLocal?: string | null; // "2026-08-31 17:01:18", hora local sin zona
  activityType?: { typeKey?: string | null } | null;
  distance?: number | null; // metros
  duration?: number | null; // segundos
  elapsedDuration?: number | null;
  movingDuration?: number | null;
  elevationGain?: number | null; // metros
  isParent?: boolean | null;
  parentId?: number | null;
}

// ---------- Utilidades ----------

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fallar = (mensaje: string): never => {
  console.error(`Error: ${mensaje}`);
  process.exit(1);
};
const isoDia = (d: Date) => d.toISOString().slice(0, 10);
const sumarDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDia(d);
};

// ---------- Argumentos ----------

const argDesde = (() => {
  const i = process.argv.indexOf("--desde");
  if (i === -1) return undefined;
  const v = process.argv[i + 1];
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) fallar("--desde necesita una fecha AAAA-MM-DD.");
  return v;
})();

const clave = process.env.GARMIN_API_KEY?.trim();
if (!clave) fallar("falta GARMIN_API_KEY (en local, ponla en el archivo .env).");

// ---------- Datos anteriores ----------

const anterior: Datos | undefined = existsSync(SALIDA)
  ? (JSON.parse(readFileSync(SALIDA, "utf8")) as Datos)
  : undefined;
// Si lo que hay son datos de prueba (o nada), se descarga todo el histórico.
const hayHistorico = anterior?.source === "garmin";
const hoy = isoDia(new Date());
const desde = argDesde ?? (hayHistorico ? sumarDias(hoy, -DIAS_DIARIO) : INICIO_HISTORICO);

// ---------- API ----------

async function pedir(url: string, init: RequestInit, intento = 1): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    if (intento >= 4) throw e;
    await esperar(15_000 * intento);
    return pedir(url, init, intento + 1);
  }
  if ((res.status === 429 || res.status >= 500) && intento < 4) {
    const espera = Number(res.headers.get("retry-after")) * 1000 || 30_000 * 2 ** (intento - 1);
    console.log(`Garmin respondió ${res.status}; reintento en ${Math.round(espera / 1000)} s.`);
    await esperar(espera);
    return pedir(url, init, intento + 1);
  }
  return res;
}

async function conseguirToken(): Promise<string> {
  const res = await pedir(BASE + RUTA_TOKEN, {
    method: "POST",
    headers: { Accept: "*/*", Authorization: `ApiKey ${clave}` },
  });
  if (res.status === 401 || res.status === 403) {
    fallar(
      "Garmin no acepta la clave: puede haber caducado (dura como mucho un año). " +
        "Crea una nueva en connect.garmin.com/app/settings/personalApiToken y actualiza el secret GARMIN_API_KEY.",
    );
  }
  if (!res.ok) fallar(`al pedir el token, Garmin respondió ${res.status}.`);
  // La respuesta es el propio token (un JWT) en texto plano.
  const texto = (await res.text()).trim();
  let token = texto;
  if (texto.startsWith("{")) {
    const j = JSON.parse(texto) as Record<string, unknown>;
    token = String(j.access_token ?? j.accessToken ?? j.token ?? "");
  }
  if (!token) fallar("Garmin no devolvió ningún token.");
  return token;
}

async function getJson<T>(token: string, ruta: string, params: Record<string, string | number> = {}): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const res = await pedir(BASE + ruta + (qs ? `?${qs}` : ""), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) fallar(`${ruta} respondió ${res.status}.`);
  return (await res.json()) as T;
}

// ---------- Familias de actividad ----------

// Cada tipo se clasifica por su propia clave y, si no encaja, por la de sus padres
// (indoor_cycling → cycling). Lo que no encaja va a "Otros".
const REGLAS: [RegExp, Familia][] = [
  [/cycl|bik|ride/, "Ciclismo"],
  [/run/, "Carrera"],
  [/swim/, "Natación"],
  [/strength/, "Fuerza"],
  [/walk|hik/, "Caminar"],
];

function crearClasificador(tipos: { key?: string | null; parent?: string | null }[]) {
  const padre = new Map<string, string>();
  for (const t of tipos) if (t.key && t.parent) padre.set(t.key, t.parent);
  return (clave: string | null | undefined): Familia => {
    const vistos = new Set<string>();
    for (let k = clave ?? undefined; k && !vistos.has(k); k = padre.get(k)) {
      vistos.add(k);
      for (const [re, familia] of REGLAS) if (re.test(k)) return familia;
    }
    return "Otros";
  };
}

// ---------- Descarga ----------

async function main() {
  console.log(hayHistorico ? `Actualizando desde ${desde}.` : `Carga completa desde ${desde}.`);
  const token = await conseguirToken();

  let tipos: { key?: string | null; parent?: string | null }[] = [];
  try {
    tipos = await getJson(token, RUTA_TIPOS);
  } catch {
    console.log("No se pudo leer la lista de tipos; se clasifica solo por la clave de cada actividad.");
  }
  const familiaDe = crearClasificador(tipos);

  // Se pide un día de margen por si Garmin filtra por fecha GMT y no local.
  const params = { startDate: sumarDias(desde, -1), endDate: sumarDias(hoy, 1) };
  const actividades: Actividad[] = [];
  for (let start = 0, pagina = 0; pagina < 1000; pagina++) {
    const lote = await getJson<Actividad[]>(token, RUTA_BUSQUEDA, { ...params, start, limit: POR_PAGINA });
    if (!Array.isArray(lote)) fallar("la búsqueda de actividades no devolvió una lista.");
    if (lote.length === 0) break;
    actividades.push(...lote);
    start += lote.length;
    await esperar(PAUSA_MS);
  }

  // Multideporte: si están las actividades hijas (natación, bici, carrera), se cuentan
  // ellas y no la madre, para no sumar dos veces.
  const conHijas = new Set(actividades.map((a) => a.parentId).filter((id) => id != null));
  const nuevos: Record<string, Dia> = {};
  let contadas = 0;
  for (const a of actividades) {
    if (a.isParent && a.activityId != null && conHijas.has(a.activityId)) continue;
    const dia = a.startTimeLocal?.slice(0, 10);
    if (!dia || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia < desde || dia > hoy) continue;

    const segundos = a.movingDuration || a.duration || a.elapsedDuration || 0;
    const d = (nuevos[dia] ??= { hours: 0, km: 0, elevation: 0, types: [] });
    d.hours += segundos / 3600;
    d.km += (a.distance ?? 0) / 1000;
    d.elevation += a.elevationGain ?? 0;
    const familia = familiaDe(a.activityType?.typeKey);
    if (!d.types.includes(familia)) d.types.push(familia);
    contadas++;
  }

  // Se reemplazan los días del periodo descargado y se conservan los anteriores.
  const days: Record<string, Dia> = {};
  if (hayHistorico) {
    for (const [dia, valor] of Object.entries(anterior!.days)) if (dia < desde) days[dia] = valor;
  }
  for (const [dia, d] of Object.entries(nuevos)) {
    days[dia] = {
      hours: Math.round(d.hours * 100) / 100,
      km: Math.round(d.km * 10) / 10,
      elevation: Math.round(d.elevation),
      types: d.types,
    };
  }
  const ordenados = Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)));

  mkdirSync("src/data", { recursive: true });
  const datos: Datos = { updated: new Date().toISOString(), source: "garmin", days: ordenados };
  writeFileSync(SALIDA, JSON.stringify(datos) + "\n");

  const fechas = Object.keys(ordenados);
  console.log(
    `${contadas} actividades en ${Object.keys(nuevos).length} días descargados. ` +
      `Total: ${fechas.length} días con actividad` +
      (fechas.length ? `, el primero el ${fechas[0]}.` : "."),
  );
  if (!hayHistorico && fechas.length && fechas[0] > sumarDias(INICIO_HISTORICO, 60)) {
    console.log(
      `Aviso: el primer día es el ${fechas[0]}. Si hay entrenamientos anteriores, ` +
        "la API no los devuelve y habrá que cargar la exportación completa de Garmin.",
    );
  }
}

main().catch((e: unknown) => fallar(e instanceof Error ? e.message : String(e)));

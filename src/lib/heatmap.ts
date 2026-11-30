// Prepara los datos de /deportista para pintarlos: años, semanas, días y escalones de color.
import datos from "../data/training.json";

export const PRIMER_ANO = 2020;
export const ZONA = "Europe/Madrid";

export const METRICAS = [
  { id: "horas", clave: "h", campo: "hours", nombre: "Horas" },
  { id: "km", clave: "k", campo: "km", nombre: "Km" },
  { id: "desnivel", clave: "e", campo: "elevation", nombre: "Desnivel" },
] as const;

type Metrica = (typeof METRICAS)[number];
interface DiaDatos {
  hours: number;
  km: number;
  elevation: number;
  types: string[];
}
const dias = datos.days as Record<string, DiaDatos>;

/** Fecha de hoy en España, como "AAAA-MM-DD". */
export const hoy = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** Percentil 95 de los días con valor, para que un día extremo no apague el resto. */
const p95 = (m: Metrica) => {
  const valores = Object.values(dias)
    .map((d) => d[m.campo])
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (!valores.length) return 1;
  return valores[Math.min(valores.length - 1, Math.floor(valores.length * 0.95))];
};
const techos = Object.fromEntries(METRICAS.map((m) => [m.id, p95(m)])) as Record<Metrica["id"], number>;

/** Escalón de 0 (sin valor) a 4. La escala es común a todos los años. */
const escalon = (valor: number, m: Metrica) => {
  if (!valor || valor <= 0) return 0;
  return 1 + Math.min(3, Math.floor((valor / techos[m.id]) * 4));
};

export type Celda =
  | { tipo: "vacia" } // fuera del año (relleno de la primera y la última semana)
  | { tipo: "futuro"; fecha: string }
  | {
      tipo: "dia";
      fecha: string;
      /** Escalones por métrica: h, k, e. */
      escalones: Record<Metrica["clave"], number>;
      /** Valores para el popup: horas|km|desnivel|familias. Vacío si no hubo actividad. */
      valores: string;
    };

export interface Semana {
  celdas: Celda[];
  /** Mes que empieza en esta semana (0-11), si lo hay. */
  mes?: number;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Celda de un día dentro del rango pintado. */
const celdaDe = (fecha: string, fechaHoy: string): Celda => {
  if (fecha > fechaHoy) return { tipo: "futuro", fecha };
  const d = dias[fecha];
  return {
    tipo: "dia",
    fecha,
    escalones: {
      h: d ? escalon(d.hours, METRICAS[0]) : 0,
      k: d ? escalon(d.km, METRICAS[1]) : 0,
      e: d ? escalon(d.elevation, METRICAS[2]) : 0,
    },
    valores: d ? [d.hours, d.km, d.elevation, d.types.join("+")].join("|") : "",
  };
};

export function semanasDe(ano: number, fechaHoy: string): Semana[] {
  const inicio = new Date(Date.UTC(ano, 0, 1));
  const fin = new Date(Date.UTC(ano, 11, 31));
  // Lunes de la semana del 1 de enero.
  const cursor = new Date(inicio);
  cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));

  const semanas: Semana[] = [];
  while (cursor <= fin) {
    const semana: Semana = { celdas: [] };
    for (let i = 0; i < 7; i++) {
      if (cursor < inicio || cursor > fin) {
        semana.celdas.push({ tipo: "vacia" });
      } else {
        if (cursor.getUTCDate() === 1) semana.mes = cursor.getUTCMonth();
        semana.celdas.push(celdaDe(iso(cursor), fechaHoy));
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    semanas.push(semana);
  }
  return semanas;
}

/** Las últimas `n` semanas, de lunes a domingo, terminando en la semana de hoy (vista previa de la home). */
export function semanasRecientes(n: number, fechaHoy: string): Semana[] {
  const cursor = new Date(`${fechaHoy}T00:00:00Z`);
  cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7) - (n - 1) * 7);
  const semanas: Semana[] = [];
  for (let s = 0; s < n; s++) {
    const semana: Semana = { celdas: [] };
    for (let i = 0; i < 7; i++) {
      // Se marca el mes que empieza en cada semana; en la primera, también el mes en curso.
      if (cursor.getUTCDate() === 1) semana.mes = cursor.getUTCMonth();
      else if (s === 0 && i === 0) semana.mes = cursor.getUTCMonth();
      semana.celdas.push(celdaDe(iso(cursor), fechaHoy));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    semanas.push(semana);
  }
  return semanas;
}

export function anos(fechaHoy: string) {
  const actual = Number(fechaHoy.slice(0, 4));
  const lista: number[] = [];
  for (let a = actual; a >= PRIMER_ANO; a--) lista.push(a);
  return lista;
}

export const actualizado = new Date(datos.updated);
export const fuente = (datos as { source?: string }).source ?? "garmin";

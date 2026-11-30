// Genera datos de prueba para /deportista en src/data/training.json, con el mismo formato
// que escribirá el script de Garmin. Determinista: siempre produce los mismos datos.
// Uso: npm run datos:prueba

import { writeFileSync, mkdirSync } from "node:fs";

type Familia = "Ciclismo" | "Carrera" | "Natación" | "Fuerza" | "Caminar" | "Otros";
interface Dia {
  hours: number;
  km: number;
  elevation: number;
  types: Familia[];
}

// Generador pseudoaleatorio con semilla (mulberry32).
let semilla = 20200101;
const azar = () => {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (min: number, max: number) => min + azar() * (max - min);

const actividad = (familia: Familia, finde: boolean) => {
  switch (familia) {
    case "Ciclismo": {
      const h = finde ? entre(2, 5) : entre(0.75, 2);
      const rodillo = !finde && azar() < 0.4;
      return { h, km: h * entre(24, 31), m: rodillo ? 0 : h * entre(150, 450) };
    }
    case "Carrera": {
      const h = entre(0.5, 1.4);
      return { h, km: h * entre(10, 13), m: h * entre(30, 120) };
    }
    case "Natación": {
      const h = entre(0.5, 1);
      return { h, km: h * entre(2, 3), m: 0 };
    }
    case "Fuerza":
      return { h: entre(0.5, 1.1), km: 0, m: 0 };
    case "Caminar": {
      const h = entre(0.5, 2);
      return { h, km: h * entre(4, 5.5), m: h * entre(20, 200) };
    }
    default:
      return { h: entre(0.5, 1.5), km: 0, m: 0 };
  }
};

const elegirFamilia = (): Familia => {
  const r = azar();
  if (r < 0.62) return "Ciclismo";
  if (r < 0.75) return "Carrera";
  if (r < 0.87) return "Fuerza";
  if (r < 0.93) return "Caminar";
  if (r < 0.97) return "Natación";
  return "Otros";
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const days: Record<string, Dia> = {};
const hoy = new Date();
const ayer = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() - 1));

// Algunas semanas sin entrenar (vacaciones o lesión) y una temporada más fuerte en primavera.
let semanasParado = 0;
for (let d = new Date(Date.UTC(2020, 0, 1)); d <= ayer; d.setUTCDate(d.getUTCDate() + 1)) {
  const diaSemana = (d.getUTCDay() + 6) % 7; // 0 = lunes
  if (diaSemana === 0) semanasParado = semanasParado > 0 ? semanasParado - 1 : azar() < 0.03 ? Math.ceil(entre(1, 3)) : 0;
  if (semanasParado > 0) continue;

  const finde = diaSemana >= 5;
  const mes = d.getUTCMonth();
  const temporada = mes >= 2 && mes <= 8 ? 1.15 : 0.85;
  const probabilidad = (finde ? 0.85 : diaSemana === 0 ? 0.3 : 0.6) * temporada;
  if (azar() > probabilidad) continue;

  const familias: Familia[] = [elegirFamilia()];
  if (azar() < 0.12) familias.push(familias[0] === "Fuerza" ? "Ciclismo" : "Fuerza");

  let h = 0, km = 0, m = 0;
  for (const f of familias) {
    const a = actividad(f, finde);
    h += a.h; km += a.km; m += a.m;
  }
  days[iso(d)] = {
    hours: Math.round(h * 100) / 100,
    km: Math.round(km * 10) / 10,
    elevation: Math.round(m),
    types: [...new Set(familias)],
  };
}

mkdirSync("src/data", { recursive: true });
writeFileSync(
  "src/data/training.json",
  JSON.stringify({ updated: new Date().toISOString(), source: "prueba", days }, null, 0) + "\n",
);
console.log(`Datos de prueba: ${Object.keys(days).length} días con actividad.`);

// Años en tecnología, calculados al compilar a partir de INICIO_CARRERA (src/site.config.ts).
import { INICIO_CARRERA } from "../site.config";

/** Años desde que empezó: cambia cada 1 de enero. */
export const años = (hoy = new Date()) => hoy.getFullYear() - INICIO_CARRERA;

const UNIDADES = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
const DIEZ_A_VEINTINUEVE = [
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve",
];
const DECENAS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];

/** El número en letra delante de "años" (con apócope: "veintiún años", "treinta y un años"). Hasta 99. */
export function enLetra(n: number): string {
  if (n < 10) return UNIDADES[n] || "cero";
  if (n < 30) return DIEZ_A_VEINTINUEVE[n - 10];
  const d = Math.floor(n / 10), u = n % 10;
  return u ? `${DECENAS[d]} y ${UNIDADES[u]}` : DECENAS[d];
}

/** Para empezar una frase: "Diecisiete". */
export const añosEnLetra = () => {
  const t = enLetra(años());
  return t[0].toUpperCase() + t.slice(1);
};

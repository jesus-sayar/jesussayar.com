// Ajustes de la web que no son texto. Los textos están en src/content/home/.

/**
 * Interruptores de las páginas que aún no existen.
 * "pronto": Sector va sin enlace de descarga (se quitó el "Descarga, pronto" el 29/11/2026).
 * "activo": el enlace funciona.
 */
/**
 * Año en que empezó en tecnología. Los "17 años" de la home y el "Diecisiete años" de /tecnologia
 * se calculan con él al compilar (año actual menos este; suma uno cada 1 de enero).
 * La web se vuelve a compilar cada lunes con la carga de Garmin (y con cada push), así que como mucho tarda una semana en sumar uno.
 */
export const INICIO_CARRERA = 2009;

type Estado = "pronto" | "activo";
export const PAGINAS: Record<"sector", Estado> = {
  sector: "activo",
};

/**
 * Tipografía de texto de toda la web. Los titulares van siempre en Newsreader.
 * Elegida Instrument Sans (28/11/2026); Inter queda configurada como alternativa.
 */
export const TIPOGRAFIA_TEXTO: "--font-inter" | "--font-instrument-sans" = "--font-instrument-sans";

import { getCollection, render, type CollectionEntry } from "astro:content";
import { PAGINAS } from "../site.config";
import { años } from "./años";

type Entrada = CollectionEntry<"home">;
type Bloque = Entrada["data"]["bloque"];
type DatosDe<B extends Bloque> = Extract<Entrada["data"], { bloque: B }>;

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface OpcionesInline {
  /** false: la cursiva se pinta como texto normal. */
  cursiva?: boolean;
  /** Atributos extra por enlace, según su url (data-avatar en el hero). */
  atributos?: Record<string, string>;
  /** Clase de los enlaces. */
  claseEnlace?: string;
}

/**
 * Markdown en línea para los textos de la cabecera de los .md: *cursiva* y [enlace](url).
 * Los enlaces externos abren en otra pestaña.
 */
export function inline(texto: string, opciones: OpcionesInline = {}): string {
  const { cursiva = true, atributos = {}, claseEnlace } = opciones;
  let html = escapar(texto);
  html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, etiqueta: string, url: string) => {
    const externo = /^https?:\/\//.test(url);
    const attrs = [
      `href="${url}"`,
      claseEnlace ? `class="${claseEnlace}"` : "",
      atributos[url] ?? "",
      externo ? 'target="_blank" rel="noopener"' : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `<a ${attrs}>${etiqueta}</a>`;
  });
  html = html.replace(/\*([^*]+)\*/g, (_, t: string) => (cursiva ? `<em>${t}</em>` : t));
  return html;
}

/** Texto sin marcas de Markdown (para atributos y el menú). */
export const plano = (texto: string) =>
  texto.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*([^*]+)\*/g, "$1");

/** Carga todos los bloques de la home, ya tipados, con su cuerpo renderizado. */
export async function cargarHome() {
  const entradas = await getCollection("home");
  const buscar = <B extends Bloque>(bloque: B) => {
    const entrada = entradas.find((e) => e.data.bloque === bloque);
    if (!entrada) throw new Error(`Falta el bloque "${bloque}" en src/content/home/`);
    return entrada as Entrada & { data: DatosDe<B> };
  };

  // En el cuerpo de los .md, {años} se cambia por los años en tecnología, calculados al compilar.
  const conCuerpo = async <B extends Bloque>(bloque: B) => {
    const entrada = buscar(bloque);
    const html = entrada.rendered?.html;
    if (html) entrada.rendered!.html = html.replaceAll("{años}", String(años()));
    const { Content } = await render(entrada);
    return { ...entrada.data, Cuerpo: Content };
  };

  const hero = await conCuerpo("hero");
  const queHago = buscar("que-hago").data;
  const practica = buscar("practica").data;
  const fuera = await conCuerpo("fuera");
  const contacto = await conCuerpo("contacto");
  const pie = buscar("pie").data;

  const menu = [queHago, practica, fuera, contacto]
    .sort((a, b) => a.orden - b.orden)
    .map((s) => ({ texto: s.titulo, ancla: s.ancla }));

  return { hero, queHago, practica, fuera, contacto, pie, menu };
}

export type Home = Awaited<ReturnType<typeof cargarHome>>;

/** Atributos del hero: las palabras enlazadas cambian el avatar. */
export const AVATAR_HERO = {
  "/deportista": 'data-avatar="deporte"',
  "/tecnologia": 'data-avatar="tecnologia"',
};

/** ¿Está activa la página a la que lleva un enlace con interruptor? */
export const activa = (interruptor?: keyof typeof PAGINAS) =>
  !interruptor || PAGINAS[interruptor] === "activo";

/** Atributos de un enlace: los externos abren en otra pestaña. */
export const destino = (url: string) =>
  /^https?:\/\//.test(url) ? { href: url, target: "_blank", rel: "noopener" } : { href: url };

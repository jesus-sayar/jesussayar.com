import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Textos de la home: un archivo .md por bloque en src/content/home/.
// En los textos se puede usar *cursiva* y [enlaces](url).

const seccion = {
  orden: z.number(),
  /** Nombre de la sección: menú y antetítulo. */
  titulo: z.string(),
  /** Titular grande de la sección. */
  subtitulo: z.string(),
  /** Ancla de la sección (#que-hago). */
  ancla: z.string(),
};

const hero = z.object({
  bloque: z.literal("hero"),
  orden: z.number(),
  /** Titular. Los enlaces a /deportista y /tecnologia cambian el avatar. */
  titular: z.string(),
});

const queHago = z.object({
  bloque: z.literal("que-hago"),
  ...seccion,
  items: z.array(z.object({ titulo: z.string(), texto: z.string() })).length(3),
});

const practica = z.object({
  bloque: z.literal("practica"),
  ...seccion,
  casos: z.array(
    z.object({
      tipo: z.string(),
      sector: z.string(),
      titular: z.string(),
      /** Texto del caso. Para varios párrafos, separarlos con una línea en blanco. */
      texto: z.string(),
    }),
  ),
});

const proyecto = z.object({
  nombre: z.string(),
  /** destacado: tarjeta grande de la izquierda. mini: tarjeta pequeña. */
  tamano: z.enum(["destacado", "normal", "mini"]),
  antetitulo: z.string().optional(),
  plataforma: z.string().optional(),
  texto: z.string(),
  /** Opcional: sin enlace, la tarjeta no lleva llamada a la acción. */
  enlace: z
    .object({
      texto: z.string(),
      url: z.string(),
      /** Si la página de destino aún no existe, nombre de su interruptor en site.config.ts.
          Mientras esté en "pronto", la tarjeta sale sin enlace. */
      interruptor: z.enum(["sector"]).optional(),
    })
    .optional(),
});

const fuera = z.object({
  bloque: z.literal("fuera"),
  ...seccion,
  deporte: z.object({
    etiqueta: z.string(),
    enlace: z.object({ texto: z.string(), url: z.string() }),
  }),
  proyectos: z.object({
    etiqueta: z.string(),
    intro: z.string(),
    lista: z.array(proyecto),
  }),
});

const contacto = z.object({
  bloque: z.literal("contacto"),
  ...seccion,
  titular: z.string(),
  email: z.email(),
  /** Frase con el enlace del correo, que va donde pone {email}. */
  invitacion: z.string(),
  linkedin: z.url(),
  strava: z.url().optional(),
});

const pie = z.object({
  bloque: z.literal("pie"),
  orden: z.number(),
  texto: z.string(),
});

const home = defineCollection({
  loader: glob({ base: "./src/content/home", pattern: "*.md" }),
  schema: z.discriminatedUnion("bloque", [hero, queHago, practica, fuera, contacto, pie]),
});

export const collections = { home };

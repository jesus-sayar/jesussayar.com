// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";

// Las tipografías se descargan al compilar y se sirven desde el propio dominio,
// sin llamadas a Google desde el navegador de las visitas.
export default defineConfig({
  site: "https://jesussayar.com",
  trailingSlash: "ignore",
  integrations: [
    sitemap(),
  ],
  fonts: [
    {
      name: "Newsreader",
      cssVariable: "--font-newsreader",
      provider: fontProviders.google(),
      weights: ["300 600"],
      styles: ["normal", "italic"],
      subsets: ["latin"],
      fallbacks: ["Iowan Old Style", "Georgia", "serif"],
    },
    {
      name: "Instrument Sans",
      cssVariable: "--font-instrument-sans",
      provider: fontProviders.google(),
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Helvetica Neue", "Arial", "sans-serif"],
    },
    {
      // Letra manuscrita, solo para lo escrito a mano: la servilleta del Venn (/tecnologia) y el perfil de etapa (home).
      name: "Caveat",
      cssVariable: "--font-caveat",
      provider: fontProviders.google(),
      weights: [400, 500],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Bradley Hand", "Segoe Print", "cursive"],
    },
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.google(),
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Helvetica Neue", "Arial", "sans-serif"],
    },
  ],
});

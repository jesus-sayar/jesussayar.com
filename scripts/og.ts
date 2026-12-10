// Genera las imágenes de las vistas previas (Open Graph) de 1200 × 630 px en public/og/:
// el avatar de cada página sobre el fondo papel, el nombre en Newsreader y, en las interiores,
// la palabra de la página en cursiva terracota.
//
// Uso: npm run build && npm run og
// Necesita la web compilada (saca las tipografías de dist/) y Google Chrome instalado.
// Solo hay que volver a lanzarlo si cambian el avatar, el nombre o los colores.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = resolve(import.meta.dirname, "..");
const DIST = join(RAIZ, "dist");
const SALIDA = join(RAIZ, "public", "og");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const IMAGENES = [
  { archivo: "home.png", avatar: "avatar-v2.png", palabra: "" },
  { archivo: "deportista.png", avatar: "avatar-deporte.png", palabra: "Deportista" },
  { archivo: "tecnologia.png", avatar: "avatar-tecnologia.png", palabra: "Tecnología" },
];

// Las @font-face de la web compilada, con las rutas apuntando a dist/ y nombres de familia sencillos.
const html = readFileSync(join(DIST, "index.html"), "utf8");
const fuentes = [...html.matchAll(/@font-face\{[^}]*url\([^}]*\}/g)]
  .map((m) => m[0])
  .filter((r) => /Newsreader|Instrument Sans/.test(r))
  .map((r) =>
    r
      .replace(/font-family:"?Newsreader[^;"]*"?;/, "font-family:Serif;")
      .replace(/font-family:"?Instrument Sans[^;"]*"?;/, "font-family:Sans;")
      .replace(/url\("(\/_astro\/[^"]+)"\)/g, (_, ruta) => `url("${pathToFileURL(join(DIST, ruta)).href}")`),
  )
  .join("\n");

const plantilla = (avatar: string, palabra: string) => `<!doctype html>
<html><head><meta charset="utf-8"><style>
${fuentes}
* { margin: 0; box-sizing: border-box; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
body {
  background: #F6F5F1; color: #191B1F;
  display: flex; align-items: center; gap: 64px; padding: 0 96px 0 104px;
}
img { width: 400px; height: 400px; flex: none; }
.nombre { font-family: Serif; font-weight: 400; font-size: 104px; line-height: 1; letter-spacing: -.025em; }
.palabra { font-family: Serif; font-style: italic; font-size: 64px; line-height: 1.1; color: #A8432B; margin-top: 14px; letter-spacing: -.015em; }
.dominio { font-family: Sans; font-size: 26px; color: #6B6E74; margin-top: 40px; }
</style></head><body>
<img src="${pathToFileURL(join(RAIZ, "src", "assets", "avatar", avatar)).href}" alt="">
<div>
  <div class="nombre">Jesús Sayar</div>
  ${palabra ? `<div class="palabra">${palabra}</div>` : ""}
  <div class="dominio">jesussayar.com</div>
</div>
</body></html>`;

mkdirSync(SALIDA, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "og-"));
for (const { archivo, avatar, palabra } of IMAGENES) {
  const pagina = join(tmp, archivo.replace(".png", ".html"));
  writeFileSync(pagina, plantilla(avatar, palabra));
  execFileSync(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1200,630",
    "--virtual-time-budget=3000",
    `--screenshot=${join(SALIDA, archivo)}`,
    pathToFileURL(pagina).href,
  ], { stdio: "ignore" });
  console.log(`public/og/${archivo}`);
}

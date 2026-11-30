# Plan: página Deportista (`/deportista`), el mapa de calor de entrenamientos

Última actualización: 27 de noviembre de 2026, tras una sesión de preguntas para cerrar el plan. Spec original en Obsidian: `Proyectos Personales/Desarrollo/Web Personal/TrainingTraker.md`.

## Qué es

Una página de `jesussayar.com/deportista` con un calendario por año (del actual hasta 2020, en orden descendente) en el que cada día se colorea según la métrica elegida. Inspirada en el calendario de twitchtracker.com. Se llega desde la palabra "deportista" del hero (siempre enlazada) y desde la vista previa de "Fuera de la oficina", con el pie **"Desde 2020, día a día ↗"**, que se activa poniendo `deportista: "activo"` en `src/site.config.ts`.

## Estado (28/11/2026)

- **Fases 1 y 2 hechas.** La página existe con datos de prueba:
  - `scripts/fake-training.ts` (`npm run datos:prueba`) genera `src/data/training.json` con `"source": "prueba"`. La nota del pie dice "Datos de prueba" mientras sea así.
  - `src/lib/heatmap.ts` prepara años, semanas, escalones (percentil 95, común a todos los años) y valores.
  - `src/components/Heatmap.astro` pinta el calendario en HTML y CSS (rejilla de `span`, más ligera que SVG para unas 2.500 celdas) y lleva el selector, la leyenda, el popup, el resaltado de la semana y el teclado.
- **Etiquetas de los días:** como twitchtracker, las siete (Lun a Dom), y los meses encima ("Ene", "Feb"…). El año va en la esquina vacía encima de "Lun", en el color del texto y en seminegrita (28/11/2026). Se probó un título por año encima de cada bloque y se descartó porque rompe el flujo continuo hacia abajo.
- **Vista previa en la home** (`src/components/HeatmapPreview.astro`): las últimas 20 semanas en Horas (14 en móvil), a la derecha del texto de Deporte. Todo el bloque enlaza a `/deportista`; sin popups. Con el interruptor en "pronto", sale apagada y sin enlace.
- **Móvil:** cada año hace scroll horizontal y arranca mostrando los meses más recientes.
- **Fases 3 y 4 hechas (28/11/2026), sin probar aún con la clave real:**
  - `scripts/garmin.ts` (`npm run datos:garmin`, o `-- --desde 2020-01-01`). Sin dependencias. Si `training.json` tiene datos de prueba, hace la carga completa desde 2020; si ya son de Garmin, vuelve a bajar los últimos 14 días y conserva el resto. En local lee la clave de `.env` (`GARMIN_API_KEY=…`, ignorado en git).
  - Campos (del OpenAPI de la API personal, `SummarizedActivityDTO`): `startTimeLocal` ("2026-08-31 17:01:18"), `movingDuration`, `duration` y `elapsedDuration` (s), `distance` y `elevationGain` (m), `activityType.typeKey`. El token es un JWT en texto plano. La familia se saca de `typeKey` y de sus padres (`/activity-service/activity/activityTypes/simple`). En multideporte se cuentan las actividades hijas y no la madre. Se pide un día de margen por si el filtro de fechas va en GMT.
  - Probado contra un servidor falso: sin clave, clave caducada, carga completa, actualización diaria, multideporte y fecha mal escrita.
  - `.github/workflows/garmin.yml`: cron semanal, los lunes a las 05:15 UTC (diario hasta el 30/11/2026) y ejecución manual con el campo `desde`. Hace commit siempre y luego llama a `deploy.yml` (los commits de una Action no lanzan otras).
  - `.github/workflows/deploy.yml`: compila y publica en Pages con cada push a `main`. `public/CNAME` con `jesussayar.com`.
- **Pendiente:** crear la clave, la primera carga real (comprobar hasta qué fecha llega), subir a GitHub y la fase 5.

## Decisiones tomadas

- **Fuente de datos:** la **API personal de Garmin Connect**, leída cada semana por un job de GitHub Actions. Si la API no devuelve el histórico hasta 2020, la carga inicial se hace con la exportación completa de la cuenta de Garmin. Todas las actividades desde 2020 están en Garmin, así que es la única fuente.
- **Actividades:** se cuentan todos los tipos.
- **Privacidad:** sin nombre de la actividad (puede delatar sitios), sin hora, sin ubicación ni GPS y sin ids de Garmin. Solo se publican totales por día y la familia de actividad. Solo se piden actividades, nunca datos de salud. El calendario deja ver los días sin entrenar, y se acepta: sin hora ni lugar no dice dónde está, y los datos llegan al día siguiente.
- **Web:** Astro estático. El calendario es un componente de Astro con TypeScript, sin framework de UI.
- **Hosting:** GitHub Pages con el repositorio público.
- **Modo:** claro, como el resto de la web (v4-sobria).
- **Fuera de alcance:** clic en un día para ver el detalle, filtrar por deporte, totales por año y métrica de esfuerzo.

### Fuentes descartadas

- **API de Strava:** su API Policy (vigente desde el 1 de junio de 2026, [strava.com/legal/api_policy](https://www.strava.com/legal/api_policy)) solo permite mostrar los datos al propio usuario (§2.3 y §6.2), prohíbe guardarlos más de 7 días (§6.2 y §5.5) y prohíbe publicarlos agregados o derivados (§5.4). No hay excepción para los datos propios. Los datos siguen siendo de Jesús: lo que restringe es el canal (la API), no los datos. La exportación manual de la cuenta (§6.6) sí se podría usar, pero no se puede automatizar.
- **intervals.icu:** ya no devuelve por su API las actividades que vienen de Strava, y su creador confirmó (foro, 24/10/2026) que pasará lo mismo con las de Garmin por el cambio de condiciones de Garmin. Solo aplaza el problema.
- **Librerías no oficiales de Garmin** (python-garminconnect): van contra los términos de Garmin, se rompen con cada cambio del login y dan problemas con el MFA. Con una API oficial, no tienen sentido.

### Condiciones de la API personal de Garmin

Se aceptan al crear la clave. Restringen la **clave**, no los datos: es personal, no se puede compartir y solo se puede usar en herramientas para uso personal. Garmin puede limitar las llamadas sin aviso, y si se incumplen las condiciones puede revocar la clave. No dicen nada sobre mostrar datos a terceros, guardarlos o usarlos con IA. Un script propio que alimenta una web personal sin fines comerciales encaja.

## Métricas

Si un día tiene varias actividades, se suman.

| Métrica | Dato | Unidad | Color |
| --- | --- | --- | --- |
| Horas (por defecto) | Tiempo en movimiento. Si la actividad no lo tiene (gimnasio, por ejemplo), la duración total | h | Terracota `#A8432B` (el acento de la web) |
| Km | Distancia | km | Verde salvia `#377748` |
| Desnivel | Desnivel positivo | m | Ocre `#8C5C1A` |

- **Esfuerzo:** se quita. Dependía del pulsómetro, el Relative Effort de Strava no se puede publicar y no está claro que la API de Garmin dé la Training Load.
- **Día:** se toma de la fecha de inicio en hora local, para que una salida nocturna no cambie de día.
- **Colores:** salen del acento de la v4 con la misma luminosidad y saturación (OKLCH L 0,515), cambiando solo el tono. Los tres superan 4,5:1 de contraste sobre el papel `#F6F5F1`, así que valen también para texto. El azul pizarra `#2E6C9D` de la versión anterior desaparece.
- **Formato:** español. Horas como "2 h 24 min", distancia con coma decimal ("41,3 km") y desnivel con punto de miles ("1.250 m").

## Tipos de actividad

Se agrupan en unas 6 familias en español: **Ciclismo, Carrera, Natación, Fuerza, Caminar y Otros**. Así el diccionario es pequeño y nunca sale un nombre sin traducir. Si la API de Garmin da la familia de cada actividad (`parentTypeId`), se usa directamente; si no, se clasifica con un diccionario de `typeKey` a familia, y lo que no esté en el diccionario va a "Otros".

## Interfaz

- **Cabecera:** solo el avatar arriba a la izquierda, que enlaza a la home. Sin menú.
- **Titular:** "Deportista", y debajo una entradilla en cursiva: "Mis entrenamientos desde 2020, día a día. Hay semanas en las que apetece y semanas en las que toca." (provisional, se afinará). En la pestaña: "Deportista · Jesús Sayar". Historial de la URL (27/11/2026): `/entrenos`, luego `/training-heatmap` y al final `/deportista`, que conecta con el "soy deportista" del hero.
- **Calendario:** un bloque por año, del actual a 2020 (fijo). Semanas en columnas y de lunes a domingo en filas, con los meses encima. El año en curso se pinta entero: los días que faltan, vacíos y solo con contorno. Las etiquetas de los días de la semana, en el mismo formato que twitchtracker.com (comprobarlo en el navegador al implementar, porque su calendario se dibuja con JavaScript).
- **Selector de métrica:** tres palabras en fila (Horas · Km · Desnivel). La activa va subrayada en el color de su métrica. Una métrica activa a la vez.
- **Escala de color:** cinco escalones que mezclan el color de la métrica con `--paper-2` (`#EDEBE5`, el de los días vacíos). La escala es común a todos los años para que se puedan comparar, y se satura en el percentil 95 para que un día extremo no deje el resto apagado.
- **Leyenda:** "Menos ▢▢▢▢▢ Más", pequeña, junto al selector.
- **Días a cero:** si un día tiene actividad pero 0 en la métrica elegida (gimnasio con Km o Desnivel), la celda sale vacía y el popup sigue funcionando.
- **Hover (y foco de teclado):** resalta la semana del día y abre un popup con:
  - La fecha.
  - La familia de actividad, o las familias si hay varias ("Ciclismo + Fuerza").
  - Las tres métricas, cada una en su color.
- **Estilo del popup:** el de las tarjetas de la v4: fondo papel, borde fino y Newsreader en la fecha.
- **Teclado:** una sola parada de tabulador por año; dentro, flechas para moverse entre días, que abren el popup.
- **Móvil:** scroll horizontal del calendario.
- **Nota del pie:** "Datos sincronizados cada semana." (antes "a diario"; la carga pasó a semanal el 30/11/2026), sin mencionar Garmin (decisión del 27/11/2026). Se muestra también con los datos de prueba.

## Datos

El script escribe `src/data/training.json`, agregado por día. Los días sin actividad no aparecen.

```json
{
  "updated": "2026-11-26T05:00:00Z",
  "days": {
    "2026-11-22": { "hours": 2.4, "km": 41.3, "elevation": 520, "types": ["Ciclismo", "Fuerza"] }
  }
}
```

## Sincronización con Garmin

- **Script en TypeScript/Node**, dentro del mismo proyecto de Astro (un solo `package.json`), ejecutado por un workflow de GitHub Actions con un cron semanal. La API son dos llamadas HTTP y no hace falta librería.
- **Autenticación:**
  - La clave se crea a mano en [connect.garmin.com/app/settings/personalApiToken](https://connect.garmin.com/app/settings/personalApiToken), con caducidad de **1 año** (el máximo; no existe sin caducidad), y se guarda en el secret `GARMIN_API_KEY`.
  - En cada ejecución, el script la canjea por un token de 24 h: `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token` con la cabecera `Authorization: ApiKey …`. No hay refresh token que rotar.
  - El script nunca imprime la clave ni el token en los logs.
- **Renovación anual:** Garmin avisa por email una semana antes. Se crea una clave nueva y se actualiza el secret. Si caduca, el job falla, GitHub avisa por email y la web sigue mostrando los últimos datos.
- **Cada semana:** vuelve a descargar los últimos 14 días y los reemplaza en el JSON, para recoger ediciones y subidas tardías.
- **Carga inicial desde 2020:** con una ejecución manual del workflow (`workflow_dispatch`), sin prisa, porque Garmin no publica sus límites de llamadas. Si la API no llega a 2020, se procesa la exportación completa de Garmin una sola vez.
- **Commit semanal a main:** el job hace commit siempre, al menos de `updated`. Así GitHub no pausa el cron, como hace con los repos públicos tras 60 días sin actividad. El commit vuelve a publicar la web en Pages.

## Fases

1. **Datos de prueba:** generador de un JSON falso para construir la web sin Garmin.
2. **Web:** página `/deportista` con el calendario, el selector, la leyenda, el resaltado de la semana y el popup.
3. **Script de Garmin:** token, descarga, agrupación por familia, agregación y carga inicial.
4. **GitHub Action:** cron semanal, secret, commit y despliegue en Pages.
5. **Pulido:** móvil, accesibilidad, atribución a Garmin y activar el enlace en "Fuera de la oficina".

## Comprobaciones al implementar

- **Histórico:** hasta qué fecha devuelve la búsqueda de actividades de la API personal. Si no llega a 2020, pedir la exportación completa de Garmin (tarda días).
- **Campos:** los nombres exactos del tiempo en movimiento, la duración, la distancia, el desnivel y la fecha local de inicio, y si viene `parentTypeId`.
- **Límites de llamadas:** no están publicados. Espaciar las peticiones de la carga inicial.
- **Etiquetas de los días** en el calendario de twitchtracker.com.
- **Normas de marca de Garmin** ([developer.garmin.com/brand-guidelines](https://developer.garmin.com/brand-guidelines/overview/)) para el texto de la atribución.

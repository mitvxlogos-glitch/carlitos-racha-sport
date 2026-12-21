# CARLITOS RACHA SPORT

PWA móvil con backend Node.js para integrar API-FOOTBALL sin exponer la clave en el navegador.

## Despliegue del backend en Render
1. En Render: New + → Web Service → conecta este repositorio.
2. Runtime: Node. Build: `npm install`. Start: `npm start`.
3. Añade Environment Variable: `API_FOOTBALL_KEY` = tu clave privada de API-FOOTBALL.
4. Añade `ALLOWED_ORIGIN` = `https://mitvxlogos-glitch.github.io` (si la PWA se sirve desde GitHub Pages).
5. Despliega y prueba `https://TU-SERVICIO.onrender.com/api/health`.
6. Prueba `/api/status`. Solo se considera conectada si responde `ok:true`.

También se puede usar el archivo render.yaml con Blueprint.

## Endpoints
- GET /api/health — salud del servidor.
- GET /api/status — valida la clave consultando status del proveedor.
- GET /api/football/leagues?season=2026 — ligas y cobertura.
- GET /api/football/fixtures?date=2026-12-21 — partidos por fecha.
- GET /api/football/fixtures?live=all — partidos en directo.
- GET /api/football/predictions?fixture=ID — predicción del proveedor.
- GET /api/football/odds?fixture=ID — cuotas prepartido disponibles.

Todos los endpoints del proveedor se consultan desde el servidor con el encabezado x-apisports-key. Nunca añadas la clave a HTML, JavaScript del navegador, GitHub ni mensajes públicos.

## Límites y transparencia
La disponibilidad de estadísticas, predicciones y cuotas depende de la cobertura de cada liga y temporada, y de tu plan. El endpoint odds no ofrece necesariamente cuotas para todos los eventos; comprueba cobertura y respuesta real. La API-Football es de fútbol: NBA requiere el producto API-Basketball y cobertura activa separada. El motor no debe inventar cuotas ni probabilidades.

El backend aplica caché para reducir consumo de cuota. Render Free puede suspender servicios inactivos; el primer arranque puede tardar.

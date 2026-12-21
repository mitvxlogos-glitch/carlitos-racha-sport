# CARLITOS RACHA SPORT

PWA móvil de análisis y seguimiento de picks.

## Publicar gratis
1. Repositorio GitHub → Settings → Pages.
2. Build and deployment → Deploy from a branch.
3. Branch: main; folder: /(root); Save.
4. Esperar la publicación y abrir la URL HTTPS de GitHub Pages.
5. En Android Chrome: menú → Instalar aplicación.

## Funciones incluidas
- Panel de banca, ROI y resultados.
- Registro manual de picks y evaluación matemática de EV, equilibrio, ventaja y Kelly fraccional.
- Filtros de calidad de datos y vigencia de cuotas.
- Generador de combinadas de 2–3 selecciones.
- Liquidación de picks, historial, CSV y respaldo JSON.
- PWA instalable y caché estática.

## Limitaciones explícitas
Esta versión no descarga eventos, estadísticas ni cuotas en vivo. La probabilidad la ingresa el usuario y no es una predicción generada por IA. El EV solo es tan fiable como los datos ingresados. Las combinadas multiplican probabilidades suponiendo independencia; no detectan toda correlación. Para datos en vivo se necesita un backend HTTPS, proveedores con cobertura contratada y claves guardadas como variables secretas del servidor, nunca en el navegador.

Los registros se guardan en localStorage del dispositivo y no se sincronizan entre equipos. Exporta respaldos periódicamente.

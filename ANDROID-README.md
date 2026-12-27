# CARLITOS RACHA SPORT 2.0 — Android nativo

Esta carpeta contiene una aplicación Android nativa nueva en Kotlin + Jetpack Compose. No usa Floot ni WebView.

## Compilar APK de prueba
1. Abre la pestaña Actions del repositorio.
2. Ejecuta el flujo **Build Android APK** (o espera a que termine tras un push).
3. Descarga el artefacto `carlitos-racha-sport-debug-apk`.
4. Extrae `app-debug.apk` e instálalo en Android.

También puedes abrir la carpeta `android` desde Android Studio y compilar `app`.

## Backend
La aplicación usa el backend Node existente a través de HTTPS. La URL se puede cambiar en Cuenta. La clave API-FOOTBALL nunca se guarda en el APK.

URL inicial: https://carlitos-racha-sport-api.onrender.com

## Alcance de esta primera compilación
- Interfaz Android nativa y tema negro/dorado.
- Pestañas Inicio, Partidos, En vivo, IA Creator, Resultados y Cuenta.
- Mercados configurados: Ganador, Gol 1T +0.5, Córners +7.5, Goles +2.5, Ambos anotan.
- Consulta partidos del día y en vivo desde el backend.
- Ejecuta el endpoint Predictor existente y muestra solo oportunidades devueltas por el motor.
- Estado de conexión y configuración del servidor.

## Pendiente antes de publicar
- Verificar en producción el backend y su URL.
- Ampliar y auditar el motor para probabilidades independientes, correlación, control de stake y auditoría de resultados.
- Implementar notificaciones push reales (requiere backend y Firebase Cloud Messaging).
- Configurar firma release con un keystore privado del propietario. No se debe subir el keystore ni contraseñas al repositorio.
- Probar en dispositivos Android reales y revisar permisos, accesibilidad y rendimiento.

La probabilidad de consenso de cuotas no demuestra por sí sola una ventaja predictiva. El sistema debe mostrar SIN APUESTA cuando falten datos o valor.

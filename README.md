# Ajedrez · Aprende jugando

Juego web móvil y tablet, en castellano. React, TypeScript, Vite y chess.js. Sin cuentas ni conexión durante la partida. 

## Funciones
- Partida contra IA local con doce niveles de dificultad (profundidad, tiempo de búsqueda y variación de precisión; no equivalen a Elo certificado).
- Dos jugadores en el mismo dispositivo; selección por toque o arrastre; promoción a cuatro piezas, enroque, captura al paso, jaque, mate y tablas.
- Entrenador visual: sugerencia legal basada en búsqueda, flecha, alternativa(s), posible respuesta rival y explicación contextual. Las sugerencias no son una garantía de la jugada matemáticamente óptima. El motor trabaja en Web Worker.
- 22 lecciones prácticas, ocho ejercicios tácticos y ocho consejos; todas las posiciones de enseñanza tienen una solución legal verificada.
- Historial de jugadas con navegación, deshacer, continuación, progreso y estadísticas locales.
- Temas de tablero, pantalla móvil/tablet, soporte táctil y teclado, aplicación instalable y offline.

## Desarrollo
```bash
npm ci
npm test
npm run dev
npm run build
```

El build genera un service worker versionado, recursos cacheables y el manifiesto. Vite está configurado con base relativa para GitHub Pages o Cloudflare. Para GitHub Pages, en Settings → Pages selecciona GitHub Actions y ejecuta el workflow Deploy Ajedrez (main/master). Para Cloudflare Pages: npm run build, carpeta dist, Node 22. El código no necesita secretos.

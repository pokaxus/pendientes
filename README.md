# pendientes

Web app personal para organizar pendientes de **películas, series, videojuegos y libros** por niveles.

## Reglas

| Nivel | Huecos | Qué es |
|---|---|---|
| 1 | 3 | Lo que priorizo ahora |
| 2 | 5 | Los que más ganas tengo |
| 3 | ilimitado | Resto de pendientes |

- Los candidatos nuevos entran en el nivel 2 o 3.
- Lo que ya se ha visto sin estar apuntado se añade directamente al historial, con su valoración («Ya la he visto»).
- Al nivel 1 solo se sube desde el 2, si hay hueco. Entre 2 y 3 se sube y se baja libremente; si el 2 está lleno, al subir se elige cuál baja al 3.
- Nada baja del nivel 1: sale al **completarse** (valoración 0-100 y notas) o al **abandonarse** (con motivo).
- Los abandonados son una lista aparte; desde ella se puede volver al nivel 2.
- Series: cada entrada es una temporada. Al completar una, la siguiente puede ocupar su hueco en el nivel 1.

## Desarrollo

```
npm install
npm run dev     # http://localhost:5173
npm test        # reglas del tablero
npm run build
```

## Fases

- [x] 1. Niveles e historial con datos manuales
- [x] 2. Portadas y datos automáticos (TMDB, IGDB, Open Library / Google Books) mediante una Edge Function de Supabase
- [x] 3. Impresión (hoja A4 de portadas 6×9 cm y tablero imprimible)
- [x] 4. PWA instalable y sincronización con Supabase

La puesta en marcha (cuentas y claves) está en [CONFIGURACION.md](CONFIGURACION.md).

## Arquitectura

- `src/lib/rules.js`: reglas del tablero (funciones puras, con tests).
- `src/lib/store.js`: datos en `localStorage`; anota qué falta por subir.
- `src/lib/sync.js`: sincronización con la tabla `items` de Supabase (gana el cambio más reciente) y avisos en tiempo real.
- `supabase/functions/media`: Edge Function que guarda las claves secretas y consulta las APIs.
- `supabase/schema.sql`: tabla y políticas de seguridad (RLS).

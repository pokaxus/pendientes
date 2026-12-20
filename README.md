# pendientes

Web app personal para organizar pendientes de **películas, series, videojuegos y libros** por niveles.

## Reglas

| Nivel | Huecos | Qué es |
|---|---|---|
| 1 | 3 | Lo que priorizo ahora |
| 2 | 5 | Los que más ganas tengo |
| 3 | ilimitado | Resto de pendientes |

- Los candidatos nuevos entran en el nivel 2 o 3.
- Al nivel 1 solo se sube desde el 2, si hay hueco. Entre 2 y 3 se sube y se baja libremente.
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

- [x] 1. Niveles e historial con datos manuales (guardado en el navegador)
- [ ] 2. Portadas y datos automáticos (TMDB, IGDB, Open Library / Google Books)
- [ ] 3. Impresión (hoja A4 de portadas 6×9 cm y tablero imprimible)
- [ ] 4. PWA instalable y sincronización con Supabase

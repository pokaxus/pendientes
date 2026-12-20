import { describe, expect, it } from 'vitest';
import { buildPrompt, parseAiResponse, supportsAi } from './aiPrompt.js';

describe('prompt para IA', () => {
  it('solo existe para juegos y libros', () => {
    expect(supportsAi('videojuegos')).toBe(true);
    expect(supportsAi('libros')).toBe(true);
    expect(supportsAi('peliculas')).toBe(false);
  });

  it('incluye los datos, las definiciones, las opciones y las claves en orden', () => {
    const p = buildPrompt('videojuegos', { title: 'Hades', year: '2020', details: { platform: 'PC', genres: 'Rol, Indie' } });
    expect(p).toContain('Título: Hades');
    expect(p).toContain('Plataforma en la que lo jugaré: PC');
    expect(p).toContain('Géneros: Rol, Indie');
    expect(p).toContain('- dificultad: 0 = muy fácil');
    expect(p).toContain('"Metroidvania"');
    const json = JSON.parse(p.slice(p.indexOf('{')));
    expect(Object.keys(json)).toEqual([
      'intensidad', 'dificultad', 'carga_narrativa', 'complejidad', 'linealidad', 'ritmo',
      'exploracion', 'combate', 'aleatoriedad', 'importancia_trama', 'tipo_progresion', 'tipo_guardado',
    ]);
    const book = buildPrompt('libros', { title: 'Dune', details: { author: 'Frank Herbert' } });
    expect(book).toContain('Autor: Frank Herbert');
    expect(Object.keys(JSON.parse(book.slice(book.indexOf('{'))))).toContain('enganchabilidad');
    expect(book).not.toContain('tipo_guardado');
  });
});

describe('respuesta de la IA', () => {
  it('lee un JSON con texto y bloque de código alrededor', () => {
    const text = 'Aquí tienes:\n```json\n{"intensidad": 85, "dificultad": "70", "carga_narrativa": 60.6, "complejidad": 150,\n"linealidad": -3, "tipo_progresion": ["roguelike", "Por niveles"], "tipo_guardado": "Automático, libre, teletransporte"}\n```\n¡Espero que ayude!';
    const { values, missing, ignored } = parseAiResponse('videojuegos', text);
    expect(values).toMatchObject({
      intensity: '85', difficulty: '70', narrative: '61', complexity: '100', linearity: '0',
      progression: 'Roguelike, Por niveles', saveType: 'Automático, Libre (en cualquier momento)',
    });
    expect(missing).toContain('Ritmo');
    expect(ignored).toEqual(['teletransporte']);
  });

  it('acepta líneas clave: valor y nombres con tildes', () => {
    const { values } = parseAiResponse('libros', 'complejidad_lectura: 40\nDiálogos: 75\nenganchabilidad = 90');
    expect(values).toEqual({ readingComplexity: '40', dialogue: '75', hookiness: '90' });
  });

  it('avisa si no hay nada aprovechable', () => {
    expect(() => parseAiResponse('libros', 'No conozco ese libro.')).toThrow(/JSON/);
    expect(() => parseAiResponse('libros', '{"color": "azul"}')).toThrow(/ninguno/);
  });
});

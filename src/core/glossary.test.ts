import { describe, expect, it } from 'vitest';
import { GLOSSARY_SECTIONS, allGlossaryTexts, glossaryEntry, isGlossaryId } from './glossary';
import { FORBIDDEN } from './testing/language';

describe('glosario', () => {
  it('ningún texto usa lenguaje de recomendación', () => {
    const bad = allGlossaryTexts().filter((t) => FORBIDDEN.test(t));
    expect(bad).toEqual([]);
  });

  it('textos cortos de verdad (≤ ~45 palabras en la primera frase visible)', () => {
    for (const t of allGlossaryTexts()) expect(t.length).toBeGreaterThan(3);
    for (const s of GLOSSARY_SECTIONS.flatMap((x) => x.ids)) {
      const words = glossaryEntry(s).short.split(/\s+/).length;
      expect(words, s).toBeLessThanOrEqual(45);
    }
  });

  it('variantes por mercado y valor por defecto', () => {
    expect(glossaryEntry('cambio', 'crypto').title).toBe('Cambio 24 h');
    expect(glossaryEntry('cambio', 'us').title).toBe('Cambio de hoy');
    expect(glossaryEntry('volumen', 'fx').title).toContain('divisas');
    expect(glossaryEntry('volumen', 'us').title).toBe('Volumen');
    expect(glossaryEntry('rsi', 'fx').title).toBe('RSI (14)');
  });

  it('todas las secciones apuntan a entradas que existen y no se repiten', () => {
    const ids = GLOSSARY_SECTIONS.flatMap((s) => s.ids);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(isGlossaryId(id)).toBe(true);
    expect(isGlossaryId('toString')).toBe(false);
  });

  it('el detector de lenguaje funciona', () => {
    expect(FORBIDDEN.test('Es una buena oportunidad')).toBe(true);
    expect(FORBIDDEN.test('Compra ya')).toBe(true);
    expect(FORBIDDEN.test('señal fuerte')).toBe(true);
    // Palabras parecidas permitidas
    expect(FORBIDDEN.test('la salida de la zona')).toBe(false);
    expect(FORBIDDEN.test('lo que se ha comprado')).toBe(false);
  });
});

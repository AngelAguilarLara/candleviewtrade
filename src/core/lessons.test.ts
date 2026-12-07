import { describe, expect, it } from 'vitest';
import { glossary } from './glossary';
import { LESSONS, lessonById } from './lessons';

describe('micro-lecciones', () => {
  it('cada lección: ids únicos, 3 pasos y una pregunta con UNA respuesta buena', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.steps).toHaveLength(3);
      expect(l.quiz.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of l.quiz.options) expect(o.why.length).toBeGreaterThan(10);
    }
  });

  it('los enlaces al glosario existen', () => {
    for (const l of LESSONS) for (const s of l.steps) if (s.glossary) expect(glossary(s.glossary).term.length).toBeGreaterThan(1);
  });

  it('cortas: cada paso cabe en una pantalla de móvil', () => {
    for (const l of LESSONS) for (const s of l.steps) expect(s.text.length).toBeLessThan(260);
  });

  it('nunca aconseja: ninguna respuesta BUENA dice comprar o vender', () => {
    for (const l of LESSONS) {
      const good = l.quiz.options.find((o) => o.correct)!;
      expect(good.text.toLowerCase()).not.toMatch(/\b(compra|comprar|vende|vender)\b/);
    }
  });

  it('lessonById', () => {
    expect(lessonById('rsi')?.title).toBe('El RSI y la sobreventa');
    expect(lessonById('nada')).toBeNull();
  });

  it('la respuesta correcta no está siempre en el mismo sitio', () => {
    const pos = new Set(LESSONS.map((l) => l.quiz.options.findIndex((o) => o.correct)));
    expect(pos.size).toBeGreaterThan(1);
  });
});

import { describe, expect, it } from 'vitest';
import { glossary } from './glossary';
import { LESSON_GROUPS, LESSONS, lessonById, lessonGroup } from './lessons';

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
    for (const l of LESSONS)
      for (const s of l.steps) if (s.glossary) expect(glossary(s.glossary).term.length).toBeGreaterThan(1);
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

  it('las de «Leer velas» no suenan a señal: sin «alcista/bajista», «giro seguro» ni «confirma»', () => {
    const bad = /(alcista|bajista|giro seguro|confirma|señal de (compra|venta))/i;
    for (const l of LESSONS.filter((x) => x.group === 'velas')) {
      for (const s of l.steps) expect(s.text).not.toMatch(bad);
      expect(l.quiz.options.find((o) => o.correct)!.text).not.toMatch(bad);
    }
  });

  it('el glosario de formas de velas tampoco suena a señal', () => {
    const bad = /(alcista|bajista|giro seguro|confirma|señal de (compra|venta))/i;
    for (const id of ['formas-vela', 'doji', 'martillo', 'envolvente'] as const) {
      const g = glossary(id);
      expect(g.short + ' ' + (g.long ?? '')).not.toMatch(bad);
    }
  });

  it('no se habla de «compradores contra vendedores» (en cada operación hay uno de cada)', () => {
    for (const l of LESSONS.filter((x) => x.group === 'velas')) {
      const all = [...l.steps.map((s) => s.text), ...l.quiz.options.flatMap((o) => [o.text, o.why])].join(' ');
      expect(all).not.toMatch(/(compradores|vendedores|los que compraban|los que vendían)/i);
    }
  });

  it('cada grupo tiene lecciones y todas tienen grupo conocido', () => {
    for (const g of LESSON_GROUPS) expect(LESSONS.some((l) => lessonGroup(l) === g.id)).toBe(true);
    for (const l of LESSONS) expect(LESSON_GROUPS.map((g) => g.id)).toContain(lessonGroup(l));
  });

  it('la respuesta correcta no está siempre en el mismo sitio', () => {
    const pos = new Set(LESSONS.map((l) => l.quiz.options.findIndex((o) => o.correct)));
    expect(pos.size).toBeGreaterThan(1);
  });
});

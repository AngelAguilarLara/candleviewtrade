import { describe, expect, it } from 'vitest';
import { GLOSSARY, GLOSSARY_SECTIONS, whatIs } from './glossary';

describe('whatIs', () => {
  it('concuerda artículo y verbo con cada término del glosario', () => {
    const q = Object.fromEntries(GLOSSARY.map((e) => [e.term, whatIs(e.term)]));
    expect(q).toMatchObject({
      Vela: '¿Qué es la vela?',
      RSI: '¿Qué es el RSI?',
      MACD: '¿Qué es el MACD?',
      'Bandas de Bollinger': '¿Qué son las bandas de Bollinger?',
      Operaciones: '¿Qué son las operaciones?',
      Noticias: '¿Qué son las noticias?',
      'Datos con retraso': '¿Qué son los datos con retraso?',
      'Techos y suelos': '¿Qué son los techos y suelos?',
      'Formas de velas': '¿Qué son las formas de velas?',
      'Patrón envolvente': '¿Qué es el patrón envolvente?',
      Doji: '¿Qué es el doji?',
      Martillo: '¿Qué es el martillo?',
      'Media móvil': '¿Qué es la media móvil?',
      'Lectura de indicadores': '¿Qué es la lectura de indicadores?',
      'Apertura y cierre': '¿Qué son la apertura y el cierre?',
      'Máximo y mínimo': '¿Qué son el máximo y el mínimo?',
      'Sobrecompra y sobreventa': '¿Qué son la sobrecompra y la sobreventa?',
      'Heikin-Ashi': '¿Qué es Heikin-Ashi?',
      'Par de divisas': '¿Qué es el par de divisas?',
    });
  });

  it('nunca produce "es las/los" ni "son el/la"', () => {
    for (const e of GLOSSARY) {
      expect(whatIs(e.term)).not.toMatch(/¿Qué es (las|los) /);
      expect(whatIs(e.term)).not.toMatch(/¿Qué son (el|la) [^y]*\?$/);
    }
  });
});

describe('glosario: lenguaje y secciones', () => {
  it('ningún texto usa lenguaje de recomendación', () => {
    // Imperativos y consejos (describir "alguien compra y otro vende" o negar "no garantiza" está bien).
    const PROHIBIDAS =
      /(compra|vende|entra|sal) (ya|ahora)|(compre|venda|deberías|debes|te recomiendo|recomendamos|oportunidad|objetivo de precio|garantizado|seguro que)/i;
    const bad = GLOSSARY.flatMap((e) => [e.term, e.short, e.long]).filter((t) => PROHIBIDAS.test(t));
    expect(bad).toEqual([]);
  });

  it('las secciones de Aprende cubren todo el glosario sin repetir', () => {
    const ids = GLOSSARY_SECTIONS.flatMap((s) => s.ids);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(GLOSSARY.map((e) => e.id).sort());
  });
});

import { describe, expect, it } from 'vitest';
import { GLOSSARY, whatIs } from './glossary';

describe('whatIs', () => {
  it('concuerda artículo y verbo con cada término del glosario', () => {
    const q = Object.fromEntries(GLOSSARY.map((e) => [e.term, whatIs(e.term)]));
    expect(q).toMatchObject({
      Vela: '¿Qué es la vela?',
      RSI: '¿Qué es el RSI?',
      MACD: '¿Qué es el MACD?',
      'Bandas de Bollinger': '¿Qué son las bandas de Bollinger?',
      Operaciones: '¿Qué son las operaciones?',
      'Datos con retraso': '¿Qué son los datos con retraso?',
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

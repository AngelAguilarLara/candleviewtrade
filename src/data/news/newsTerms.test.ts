import { describe, expect, it } from 'vitest';
import { glossary, whatIs } from '../../core/glossary';
import { glossaryChip, NEWS_TERMS } from './newsTerms';

describe('glossaryChip (palabras de economía en titulares reales)', () => {
  it('titulares reales de Cinco Días (6 y 7 de diciembre de 2026)', () => {
    expect(glossaryChip('Hernández de Cos afronta su primer examen para convertirse en presidente del BCE')).toBe('bce');
    expect(glossaryChip('La caída de las tecnológicas estropea la semana de Wall Street')).toBe('wall-street');
    expect(glossaryChip('El Ibex recupera los 19.600 puntos impulsado por Inditex')).toBe('ibex');
    expect(glossaryChip('OpenAI incumple sus objetivos de ingresos y reabre las dudas sobre su financiación y salida a Bolsa')).toBe('salida-bolsa');
    expect(glossaryChip('Es importante que España llegue al 5% del PIB en defensa')).toBe('pib');
  });

  it('como mucho una, la que aparece antes', () => {
    expect(glossaryChip('La Fed baja los tipos y Wall Street lo celebra')).toBe('fed');
    expect(glossaryChip('Wall Street sube tras la Fed')).toBe('wall-street');
  });

  it('falsos positivos: palabras corrientes y trozos de palabra', () => {
    expect(glossaryChip('Resultados electorales: el PP gana en Madrid')).toBeNull();
    expect(glossaryChip('El bono social eléctrico llega a más familias')).toBeNull();
    expect(glossaryChip('La inflación de la vivienda preocupa a los jóvenes')).toBeNull();
    expect(glossaryChip('Federico, el fedatario público')).toBeNull();
    expect(glossaryChip('La ropa de invierno se encarece')).toBeNull();
    expect(glossaryChip('Distintos tipos de interesados en la compra')).toBeNull();
    expect(glossaryChip('El arancel de Trump a los coches europeos')).toBe('aranceles');
  });

  it('cada palabra tiene su entrada de glosario y una pregunta bien concordada', () => {
    for (const { id } of NEWS_TERMS) expect(glossary(id).term.length).toBeGreaterThan(1);
    expect(whatIs(glossary('fed').term)).toBe('¿Qué es la Fed?');
    expect(whatIs(glossary('aranceles').term)).toBe('¿Qué son los aranceles?');
    expect(whatIs(glossary('opa').term)).toBe('¿Qué es una opa?');
    expect(whatIs(glossary('ibex').term)).toBe('¿Qué es el Ibex 35?');
    expect(whatIs(glossary('pib').term)).toBe('¿Qué es el PIB?');
  });
});

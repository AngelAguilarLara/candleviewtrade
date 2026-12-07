import type { GlossaryId } from '../../core/glossary';
import { normTitle } from './parse';
import { hasTerm } from './relevance';

/**
 * Palabras de economía en los titulares que tienen su "¿Qué es…?" (Noticias 2c). Solo frases inequívocas:
 * "resultados" (también electorales), "bonos" (bono social), "dividendo" o "inflación" a secas quedan fuera.
 * Ya normalizadas (minúsculas, sin tildes, signos como espacios).
 */
export const NEWS_TERMS: { id: GlossaryId; terms: string[] }[] = [
  { id: 'fed', terms: ['fed', 'reserva federal'] },
  { id: 'bce', terms: ['bce', 'banco central europeo'] },
  { id: 'tipos-interes', terms: ['tipos de interes', 'subida de tipos', 'bajada de tipos', 'rebaja de tipos', 'recorte de tipos', 'sube los tipos', 'baja los tipos'] },
  { id: 'banco-central', terms: ['banco central', 'bancos centrales'] },
  { id: 'ipc', terms: ['ipc'] },
  { id: 'pib', terms: ['pib'] },
  { id: 'aranceles', terms: ['arancel', 'aranceles', 'arancelaria', 'arancelario', 'arancelarias', 'arancelarios'] },
  { id: 'opep', terms: ['opep'] },
  { id: 'recesion', terms: ['recesion'] },
  { id: 'prima-riesgo', terms: ['prima de riesgo'] },
  { id: 'opa', terms: ['opa', 'opas'] },
  { id: 'salida-bolsa', terms: ['opv', 'salida a bolsa', 'estreno en bolsa'] },
  { id: 'wall-street', terms: ['wall street'] },
  { id: 'ibex', terms: ['ibex', 'ibex 35'] },
];

/**
 * Como mucho UNA palabra por titular (más sería ruido): la que aparece antes. Null si no hay ninguna.
 */
export function glossaryChip(title: string): GlossaryId | null {
  const text = normTitle(title);
  let best: { id: GlossaryId; at: number } | null = null;
  for (const { id, terms } of NEWS_TERMS) {
    for (const t of terms) {
      if (!hasTerm(text, t)) continue;
      const at = ` ${text} `.indexOf(` ${t} `);
      if (!best || at < best.at) best = { id, at };
    }
  }
  return best?.id ?? null;
}

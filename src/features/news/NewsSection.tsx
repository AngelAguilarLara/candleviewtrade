import { useEffect, useId, useState } from 'react';
import { formatDataTime } from '../../core/format/date';
import { loadCompanyNews, loadSpanishNews, useNews, type NewsResult } from '../../data/news/newsFeed';
import { diversify, type NewsItem } from '../../data/news/parse';
import { mentions, topicFor } from '../../data/news/relevance';
import { glossaryChip } from '../../data/news/newsTerms';
import { glossary, whatIs } from '../../core/glossary';
import { openHelp } from '../../app/router';
import { useKeys } from '../../state/keysStore';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';

/**
 * "Noticias" al final de "Lectura y datos" (requisito "Público" y crítica de la investigación):
 * plegada al empezar; titulares de economía en español y, arriba, los que mencionan el mercado abierto.
 * Sin colores de sube/baja, sin "última hora", sin contadores de novedades, sin valoraciones.
 * Solo titular, medio, hora y enlace a la noticia original.
 */

const FIRST = 5;
const MAX = 15;

const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto', style: 'short' });
const rtfLong = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
/** "hace 5 min", "hace 2 h", "ayer", "hace 3 días". */
export function timeAgo(ms: number, now = Date.now()): string {
  const min = Math.round((now - ms) / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return rtf.format(-min, 'minute');
  const h = Math.round(min / 60);
  if (h < 24) return rtf.format(-h, 'hour');
  return rtfLong.format(-Math.round(h / 24), 'day');
}

/** Hora actual renovada cada minuto, solo mientras `on` (los "hace 5 min" no se quedan congelados). */
function useMinuteClock(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [on]);
  // Al abrir tras un rato cerrada, el primer pintado ya usa la hora de ahora (no la del montaje).
  return on ? Math.max(now, Date.now()) : now;
}

/** Por qué no hay titulares, en llano. */
function failText(r: NewsResult): string {
  return r.reason === 'offline'
    ? 'Sin conexión: los titulares aparecerán cuando vuelva la red.'
    : 'Los medios no responden ahora mismo. Se vuelve a probar en unos minutos.';
}

export function NewsSection({ exchange, symbol }: { exchange: string; symbol: string }) {
  const [open, setOpen] = useState(false);
  // Los medios del intermediario solo se piden al abrir las noticias la primera vez (ahorra peticiones);
  // mientras llegan, se sigue viendo lo de Cinco Días.
  const [opened, setOpened] = useState(false);
  const now = useMinuteClock(open);
  const help = useHelp();
  const base = useNews('es', () => loadSpanishNews());
  const full = useNews(opened ? 'es+' : null, () => loadSpanishNews({ proxy: true }));
  const es = full ?? base;
  const topic = topicFor(exchange, symbol);
  const mentioned = es && topic ? es.items.filter((n) => mentions(n, topic)) : [];
  const fhKey = useKeys((s) => s.finnhub);
  const showEnglish = exchange === 'US' && !!fhKey;
  const listId = useId();

  // Resumen de una línea en la cabecera plegada (sin contadores de "nuevas": solo lo que hay).
  const summary = !es
    ? 'Cargando titulares…'
    : es.failed
      ? es.reason === 'offline'
        ? 'Sin conexión'
        : 'No se han podido cargar'
      : mentioned.length && topic
        ? `${mentioned.length > FIRST ? `Más de ${FIRST}` : mentioned.length} ${mentioned.length === 1 ? 'titular habla' : 'titulares hablan'} ${topic.generic ? 'de criptomonedas' : 'de este mercado'}`
        : 'Economía hoy, en español';

  return (
    <section aria-label="Noticias">
      <div className="mb-2 flex items-center gap-1">
        <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Noticias</h4>
        <HelpButton {...help} entry="noticias" />
      </div>
      <HelpText {...help} entry="noticias" className="mb-2" />
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setOpened(true);
        }}
        aria-expanded={open}
        aria-controls={listId}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border px-3 text-left text-sm hover:bg-surface"
      >
        <span>{summary}</span>
        <svg
          viewBox="0 0 24 24"
          className={`size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div id={listId} className="mt-3 flex flex-col gap-4">
          <p className="text-xs text-muted">
            Una noticia puede influir en el precio, o no. Muchas veces el precio ya se había movido antes de que saliera. No
            es una recomendación.
          </p>
          <SpanishNews result={es} mentioned={mentioned} label={topic?.label ?? null} now={now} />
          {showEnglish ? <EnglishNews symbol={symbol} fhKey={fhKey} now={now} /> : null}
        </div>
      ) : null}
    </section>
  );
}

function SpanishNews({
  result,
  mentioned,
  label,
  now,
}: {
  result: NewsResult | null;
  mentioned: NewsItem[];
  label: string | null;
  now: number;
}) {
  const [all, setAll] = useState(false);
  if (!result) return <Loading className="h-24" />;
  if (result.failed) return <p className="text-sm text-muted">{failText(result)}</p>;
  const top = diversify(mentioned).slice(0, FIRST);
  const ids = new Set(top.map((n) => n.id));
  const rest = diversify(result.items.filter((n) => !ids.has(n.id)));
  const shown = rest.slice(0, all ? MAX : FIRST);
  return (
    <div className="flex flex-col gap-3">
      {result.savedAt !== null ? <Saved at={result.savedAt} /> : null}
      {result.auth ? <SessionNote /> : null}
      {mentioned.length && label ? (
        <div>
          <h5 className="mb-1 text-xs font-semibold">{label}</h5>
          <NewsList items={top} now={now} />
        </div>
      ) : null}
      {/* Si todos los titulares están arriba (mencionan el mercado), no se repite "no hay titulares". */}
      {shown.length || !mentioned.length ? (
        <div>
          <h5 className="mb-1 text-xs font-semibold">Economía hoy</h5>
          {shown.length ? (
            <NewsList items={shown} now={now} />
          ) : (
            <p className="text-sm text-muted">No hay titulares de los últimos 3 días.</p>
          )}
          {!all && rest.length > FIRST ? (
            <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-11 text-sm font-medium text-accent">
              Ver más titulares
            </button>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-muted">
        {sourcesText(result)} Solo el titular: la noticia se abre en su web.
        {result.missing.length ? ` ${listEs(result.missing)} no ${result.missing.length === 1 ? 'ha' : 'han'} respondido.` : ''}
      </p>
    </div>
  );
}

/** "a, b y c". */
function listEs(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

function sourcesText(r: NewsResult): string {
  return r.sources.length === 1 ? `Fuente: ${r.sources[0]}.` : `Fuentes: ${listEs(r.sources)}.`;
}

/** La sesión de la app ha caducado: faltan los medios que pasan por el intermediario. */
function SessionNote() {
  return (
    <p className="text-xs text-muted">
      Tu acceso a la app ha caducado y faltan algunos medios.{' '}
      <a href="/api/entrar" className="font-medium text-accent underline">
        Volver a entrar
      </a>
    </p>
  );
}

/** Acciones de EE. UU. con clave de Finnhub: noticias de la empresa, en inglés, aparte y plegadas. */
function EnglishNews({ symbol, fhKey, now }: { symbol: string; fhKey: string; now: number }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm"
      >
        <span>
          Sobre {symbol} <span className="text-muted">(en inglés, Finnhub)</span>
        </span>
        <svg
          viewBox="0 0 24 24"
          className={`size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {/* Solo se pide al abrirlo (gasta una consulta de la clave del usuario). */}
      {open ? (
        <div id={listId}>
          <EnglishList symbol={symbol} fhKey={fhKey} now={now} />
        </div>
      ) : null}
    </div>
  );
}

function EnglishList({ symbol, fhKey, now }: { symbol: string; fhKey: string; now: number }) {
  const r = useNews(`fh:${symbol}`, () => loadCompanyNews(fhKey, symbol));
  return (
    <div className="px-3 pb-3">
      {!r ? (
        <Loading className="h-16" />
      ) : r.failed ? (
        <p className="text-sm text-muted">
          {r.reason === 'offline'
            ? failText(r)
            : 'No se han podido cargar. Si sigue pasando, revisa la clave de Finnhub en Ajustes › Bolsa y divisas.'}
        </p>
      ) : r.items.length ? (
        <>
          {r.savedAt !== null ? <Saved at={r.savedAt} /> : null}
          <NewsList items={r.items.slice(0, FIRST)} now={now} />
        </>
      ) : (
        <p className="text-sm text-muted">No hay noticias de esta empresa en los últimos 7 días.</p>
      )}
    </div>
  );
}

function Loading({ className }: { className: string }) {
  return (
    <div role="status" className={`skeleton rounded-lg ${className}`}>
      <span className="sr-only">Cargando titulares</span>
    </div>
  );
}

/** Copia guardada: no siempre es falta de conexión (puede fallar solo un medio o la clave). */
function Saved({ at }: { at: number }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <span className="size-1.5 rounded-full bg-muted" aria-hidden />
      No se han podido actualizar · titulares guardados: {formatDataTime(at)}
    </p>
  );
}

function NewsList({ items, now }: { items: NewsItem[]; now: number }) {
  return (
    <ul className="flex flex-col">
      {items.map((n) => {
        // Solo en titulares en español (los de Finnhub van en inglés).
        const chip = n.lang === 'es' ? glossaryChip(n.title) : null;
        return (
        <li key={n.id}>
          <a
            href={n.url}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            lang={n.lang}
            className="-mx-2 flex min-h-11 flex-col justify-center rounded-lg px-2 py-1.5 hover:bg-surface"
          >
            <span className="text-sm leading-snug">{n.title}</span>
            <span className="mt-0.5 text-xs text-muted">
              <span lang="es">
                {timeAgo(n.publishedAt, now)} · {n.source}
              </span>
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </span>
          </a>
          {/* Fuera del enlace: un control dentro de otro no se puede usar bien con teclado ni lector de pantalla. */}
          {chip ? (
            <button
              type="button"
              onClick={() => openHelp(chip)}
              className="-mt-1 mb-1 flex min-h-10 items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <span aria-hidden className="grid size-[18px] place-items-center rounded-full border border-current text-xs leading-none font-semibold">
                ?
              </span>
              {whatIs(glossary(chip).term)}
            </button>
          ) : null}
        </li>
        );
      })}
    </ul>
  );
}

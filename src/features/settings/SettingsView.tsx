import { useState } from 'react';
import { forgetBinanceHost } from '../../data/binance/hosts';
import { clearCache as clearIndexedDbCache } from '../../data/cache/db';
import { promptInstall, useInstallState } from '../../app/pwa';
import { useIsLightTheme } from '../../app/theme';
import { resetWatchCache, useMarkets } from '../../data/markets';
import { ConnectKeyCard } from '../keys/ConnectKeyCard';
import { FinnhubKeyCard } from '../keys/FinnhubKeyCard';
import { PALETTES, useSettings, type ThemePref } from '../../state/settingsStore';
import { useToast } from '../../ui/toast';
import { LearnSection } from '../help/Learn';
import { Switch } from '../../ui/Switch';
import { resetNewsMemory } from '../../data/news/newsFeed';

const THEMES: { id: ThemePref; label: string }[] = [
  { id: 'system', label: 'Sistema' },
  { id: 'dark', label: 'Oscuro' },
  { id: 'light', label: 'Claro' },
];

/** Ajustes: apariencia, datos y "Acerca de" (con la atribución de TradingView). */
export function SettingsView({ compact = false }: { compact?: boolean }) {
  const theme = useSettings((s) => s.theme);
  const palette = useSettings((s) => s.palette);
  const flashes = useSettings((s) => s.flashes);
  const setTheme = useSettings((s) => s.setTheme);
  const setPalette = useSettings((s) => s.setPalette);
  const setFlashes = useSettings((s) => s.setFlashes);
  const source = useMarkets((s) => s.source);
  const show = useToast((s) => s.show);
  const [confirmClear, setConfirmClear] = useState(false);
  const install = useInstallState();

  function clearCache() {
    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('cvt:catalog:') || k.startsWith('cvt:sparks:')) localStorage.removeItem(k);
      }
    } catch {
      /* almacenamiento bloqueado */
    }
    forgetBinanceHost();
    resetWatchCache(); // antes de vaciar IndexedDB: que el próximo volcado no reescriba lo borrado
    resetNewsMemory();
    void clearIndexedDbCache();
    setConfirmClear(false);
    show('Caché borrada. Tus favoritos y ajustes se mantienen.');
  }

  function resetSettings() {
    useSettings.persist.clearStorage();
    useSettings.setState(useSettings.getInitialState());
    show('Ajustes restablecidos.');
  }

  return (
    <div className={`flex flex-col gap-6 ${compact ? 'p-5' : 'px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-6'}`}>
      {!compact ? <h2 className="text-lg font-semibold tracking-tight">Ajustes</h2> : null}

      <Section title="Aprende">
        <LearnSection />
      </Section>

      <Section title="Apariencia">
        <Row label="Tema">
          <Segmented options={THEMES} value={theme} onChange={setTheme} label="Tema" />
        </Row>

        <div>
          <p className="mb-2 text-sm">Colores de subida y bajada</p>
          <div className="grid gap-2" role="radiogroup" aria-label="Colores de subida y bajada">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={palette === p.id}
                onClick={() => setPalette(p.id)}
                data-palette-preview={p.id}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 text-left ${
                  palette === p.id ? 'border-accent bg-surface-2' : 'border-border hover:bg-surface'
                }`}
              >
                <PalettePreview id={p.id} />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{p.label}</span>
                  <span className="block text-xs text-muted">{p.hint}</span>
                </span>
                <span
                  className={`size-4 rounded-full border-2 ${palette === p.id ? 'border-accent bg-accent' : 'border-border'}`}
                  aria-hidden
                />
              </button>
            ))}
          </div>
        </div>

        <Row label="Destellos de precio" hint="Breve tinte al cambiar el precio">
          <Switch checked={flashes} onChange={setFlashes} label="Destellos de precio" />
        </Row>
      </Section>

      <Section title="App">
        {install === 'installed' ? (
          <Row label="App instalada" hint="Funciona sin conexión con los últimos datos guardados">
            <span className="text-sm text-up">✓</span>
          </Row>
        ) : install === 'available' ? (
          <Row label="Instalar app" hint="Acceso directo, pantalla completa y datos sin conexión">
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="min-h-9 rounded-lg bg-accent-solid px-3 text-sm font-medium text-white"
            >
              Instalar
            </button>
          </Row>
        ) : install === 'ios' ? (
          <div className="rounded-xl border border-border p-3 text-sm">
            <p className="font-medium">Instalar en iPhone/iPad</p>
            <ol className="mt-1 list-decimal pl-5 text-muted">
              <li>
                En Safari, pulsa <span className="text-text">Compartir</span> (cuadrado con flecha).
              </li>
              <li>
                Elige <span className="text-text">Añadir a pantalla de inicio</span>.
              </li>
            </ol>
          </div>
        ) : (
          <Row label="Instalar app" hint="Desde el menú del navegador: «Instalar» o «Añadir a pantalla de inicio»">
            <span className="text-xs text-muted">—</span>
          </Row>
        )}
      </Section>

      <Section title="Bolsa y divisas">
        <ConnectKeyCard compact />
        <FinnhubKeyCard />
      </Section>

      <Section title="Datos">
        <Row label="Fuente de cripto" hint="Datos públicos, sin cuenta ni clave">
          <span className="text-sm text-muted">{source ?? 'Binance'}</span>
        </Row>
        <Row label="Borrar caché local" hint="Mercados, velas guardadas y fuente (no favoritos)">
          {confirmClear ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmClear(false)} className="min-h-11 rounded-lg px-4 text-sm text-muted hover:text-text">
                Cancelar
              </button>
              <button type="button" onClick={clearCache} className="min-h-11 rounded-lg border border-down px-4 text-sm font-semibold text-down hover:bg-down/10">
                Borrar
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className="min-h-9 rounded-lg border border-border px-3 text-sm">
              Borrar…
            </button>
          )}
        </Row>
        <Row label="Restablecer ajustes" hint="Tema, colores, indicadores y tipo de gráfico">
          <button type="button" onClick={resetSettings} className="min-h-9 rounded-lg border border-border px-3 text-sm">
            Restablecer
          </button>
        </Row>
      </Section>

      <Section title="Acerca de">
        <div className="flex flex-col gap-3 text-sm">
          <p>
            <span className="font-semibold">CandleViewTrade</span>{' '}
            <span className="num text-muted">v{__APP_VERSION__}</span>
          </p>
          <p className="text-muted">
            Visor de gráficos en tiempo real. Solo muestra datos públicos de mercado: no permite operar y no es
            asesoramiento financiero.
          </p>
          <p className="text-muted">
            Gráficos con{' '}
            <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-2 hover:underline">
              TradingView Lightweight Charts™
            </a>{' '}
            — Copyright 2023 TradingView, Inc.
          </p>
          <div className="text-muted">
            <p className="font-medium text-text">De dónde salen los datos</p>
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
              <li>Criptomonedas: API pública de Binance.</li>
              <li>Acciones, fondos y divisas: Twelve Data y Finnhub, con la clave gratuita de cada uno.</li>
              <li>Noticias: titulares de Cinco Días, Expansión, La Vanguardia y 20minutos, enlazados a su web.</li>
              <li>Anuncios de tipos de interés: calendarios publicados por la Reserva Federal y el Banco Central Europeo.</li>
            </ul>
          </div>
          <details className="rounded-xl border border-border px-3 py-2">
            <summary className="cursor-pointer min-h-11 content-center py-1 font-medium">Licencias de terceros</summary>
            <ul className="mt-2 flex flex-col gap-1.5 pb-1 text-xs text-muted">
              <li>
                Lightweight Charts™ — Apache License 2.0 · TradingView, Inc. (incluye partes de tslib, BSD Zero Clause,
                Microsoft Corporation)
              </li>
              <li>React y React DOM — MIT · Meta Platforms, Inc.</li>
              <li>Zustand — MIT · Paul Henschel</li>
              <li>Tailwind CSS — MIT · Tailwind Labs, Inc.</li>
              <li>idb — ISC · Jake Archibald</li>
            </ul>
          </details>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex rounded-lg bg-surface p-0.5" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-9 rounded-md px-3 text-sm font-medium ${value === o.id ? 'bg-surface-2 text-text shadow-sm' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Dos velas de muestra con los colores de la paleta (fijos, para comparar sin aplicarla), según el tema visible. */
const PREVIEW: Record<string, { dark: [string, string]; light: [string, string] }> = {
  'verde-rojo': { dark: ['#2ebd85', '#f0616d'], light: ['#047a68', '#c62f3c'] },
  'azul-naranja': { dark: ['#56b4e9', '#e69f00'], light: ['#0072b2', '#c2410c'] },
  'turquesa-magenta': { dark: ['#2a9d8f', '#ff5c8a'], light: ['#0b7285', '#c2255c'] },
};
function PalettePreview({ id }: { id: string }) {
  const light = useIsLightTheme();
  const [up, down] = PREVIEW[id][light ? 'light' : 'dark'];
  return (
    <svg viewBox="0 0 28 24" className="h-6 w-7 shrink-0" aria-hidden>
      <line x1="8" x2="8" y1="2" y2="20" stroke={up} strokeWidth="1.5" />
      <rect x="5" y="6" width="6" height="10" rx="1" fill={up} />
      <line x1="20" x2="20" y1="4" y2="22" stroke={down} strokeWidth="1.5" />
      <rect x="17" y="8" width="6" height="11" rx="1" fill={down} />
    </svg>
  );
}

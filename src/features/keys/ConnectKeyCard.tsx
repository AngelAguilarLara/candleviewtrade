import { useId, useState } from 'react';
import { PER_DAY, tdQuota } from '../../data/stocks/quota';
import { TdError, testTdKey, tdErrorText } from '../../data/stocks/twelveData';
import { maskKey, useKeys } from '../../state/keysStore';
import { useToast } from '../../ui/toast';

const REGISTER_URL = 'https://twelvedata.com/register';
const KEYS_URL = 'https://twelvedata.com/account/api-keys';

/**
 * Conectar la cuenta gratuita de Twelve Data, explicado para quien no sabe qué es una "API key".
 * Se usa en el gráfico (al abrir una acción sin clave) y en Ajustes › Datos de bolsa.
 */
export function ConnectKeyCard({ compact = false }: { compact?: boolean }) {
  const key = useKeys((s) => s.twelveData);
  const [editing, setEditing] = useState(false);
  if (key && !editing) return <ConnectedKey onChange={() => setEditing(true)} />;
  return <KeyForm compact={compact} onDone={() => setEditing(false)} canCancel={!!key} />;
}

function ConnectedKey({ onChange }: { onChange: () => void }) {
  const key = useKeys((s) => s.twelveData);
  const setKey = useKeys((s) => s.setTwelveData);
  const clear = useKeys((s) => s.clearTwelveData);
  const show = useToast((s) => s.show);
  const left = tdQuota.remaining();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-up" aria-hidden />
        <span className="text-sm font-medium">Cuenta de Twelve Data conectada</span>
        <span className="num text-sm text-muted">{maskKey(key)}</span>
      </div>
      <p className="text-sm text-muted">
        Consultas de hoy: quedan unas <span className="num font-medium text-text">{left}</span> de {PER_DAY}. Abrir un gráfico
        de bolsa gasta 2 y cada actualización, 1 (con el mercado cerrado, ninguna). La app las reparte sola para que lleguen
        hasta medianoche (hora UTC).
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onChange} className="min-h-10 rounded-xl border border-border px-4 text-sm font-medium">
          Cambiar clave
        </button>
        <button
          type="button"
          onClick={() => {
            const prev = key;
            clear();
            show('Clave borrada de este dispositivo', { label: 'Deshacer', run: () => setKey(prev) });
          }}
          className="min-h-10 rounded-xl border border-border px-4 text-sm font-medium text-down"
        >
          Borrar clave
        </button>
      </div>
    </div>
  );
}

function KeyForm({ compact, onDone, canCancel }: { compact: boolean; onDone: () => void; canCancel: boolean }) {
  const setKey = useKeys((s) => s.setTwelveData);
  const show = useToast((s) => s.show);
  // La tarjeta puede estar a la vez en el gráfico y en Ajustes: id único por instancia.
  const inputId = useId();
  const [value, setValue] = useState('');
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<{ kind: 'idle' | 'testing' | 'error'; msg?: string }>({ kind: 'idle' });

  async function test() {
    const k = value.trim();
    if (!k) {
      setState({ kind: 'error', msg: 'Pega primero tu clave en el recuadro.' });
      return;
    }
    setState({ kind: 'testing' });
    try {
      await testTdKey(k);
      setKey(k);
      setValue('');
      setState({ kind: 'idle' });
      show('Cuenta conectada. Ya puedes ver bolsa y divisas.');
      onDone();
    } catch (e) {
      const msg =
        e instanceof TdError && e.kind === 'key'
          ? 'Esa clave no funciona. Comprueba que la has copiado entera (es una tira larga de letras y números).'
          : tdErrorText(e);
      setState({ kind: 'error', msg });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {!compact ? (
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Conecta tu cuenta gratuita para ver bolsa y divisas</h2>
          <p className="mt-1 text-sm text-muted">
            Los precios de bolsa no se pueden mostrar gratis sin más: hace falta una cuenta en un proveedor de datos. Con una
            cuenta <strong className="text-text">gratuita</strong> de Twelve Data (2 minutos, sin pagar nada) puedes ver acciones
            y fondos de EE. UU. y divisas como el euro frente al dólar. La cripto sigue funcionando sin cuenta.
          </p>
        </div>
      ) : null}

      <ol className="flex flex-col gap-2 text-sm">
        <Step n={1}>
          Crea tu cuenta gratis en{' '}
          <a href={REGISTER_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">
            twelvedata.com
          </a>{' '}
          <span className="text-muted">(se abre en otra pestaña)</span>.
        </Step>
        <Step n={2}>
          Entra en tu panel, en{' '}
          <a href={KEYS_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">
            «API Keys»
          </a>
          , y copia tu clave (una tira larga de letras y números).
        </Step>
        <Step n={3}>Pégala aquí abajo y pulsa «Probar y guardar».</Step>
      </ol>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          Tu clave de Twelve Data
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type={visible ? 'text' : 'password'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void test();
            }}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="Pega tu clave aquí"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            className="min-h-11 shrink-0 rounded-xl border border-border px-3 text-sm"
          >
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void test()}
            disabled={state.kind === 'testing'}
            className="min-h-11 rounded-xl bg-accent-solid px-5 font-medium text-white disabled:opacity-60"
          >
            {state.kind === 'testing' ? 'Probando…' : 'Probar y guardar'}
          </button>
          {canCancel ? (
            <button type="button" onClick={onDone} className="min-h-11 rounded-xl px-3 text-sm text-muted">
              Cancelar
            </button>
          ) : null}
        </div>
        <p role="status" aria-live="polite" className={`text-sm ${state.kind === 'error' ? 'text-down' : 'sr-only'}`}>
          {state.kind === 'error' ? state.msg : ''}
        </p>
      </div>

      <p className="text-xs text-muted">
        Tu clave se guarda <strong>solo en este dispositivo</strong> y solo se envía a Twelve Data. Si el dispositivo es
        compartido, otras personas podrían verla: bórrala en Ajustes cuando quieras. El plan gratuito da {PER_DAY} consultas al
        día; la app las reparte sola. Los precios de bolsa se actualizan cada minuto o así, no al segundo. Nada de esto es
        asesoramiento financiero.
      </p>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

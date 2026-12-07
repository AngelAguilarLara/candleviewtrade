import { useId, useState } from 'react';
import { testFinnhubKey } from '../../data/stocks/finnhub';
import { useFinnhubStatus, type FinnhubStatus } from '../../data/stocks/finnhubLive';
import { maskKey, useKeys } from '../../state/keysStore';
import { useToast } from '../../ui/toast';

const REGISTER_URL = 'https://finnhub.io/register';
const DASHBOARD_URL = 'https://finnhub.io/dashboard';

/** Estado de la conexión en palabras llanas (sin "API", "token" ni "WebSocket"). */
const STATUS_TEXT: Record<FinnhubStatus, { text: string; tone: 'ok' | 'muted' | 'warn' | 'bad' }> = {
  off: { text: 'Lista: se activa al abrir una acción o un par de divisas con su mercado abierto.', tone: 'muted' },
  connecting: { text: 'Conectando…', tone: 'muted' },
  open: { text: 'Funcionando en esta pestaña.', tone: 'ok' },
  'other-tab': { text: 'Se está usando en otra pestaña de este navegador (la que tengas a la vista).', tone: 'muted' },
  elsewhere: {
    text: 'Tu clave se está usando en otro dispositivo o app y solo permite uno a la vez. Aquí verás el precio cada minuto; se vuelve a probar sola.',
    tone: 'warn',
  },
  invalid: { text: 'Finnhub ha rechazado la clave. Revisa que la hayas copiado entera o pega otra.', tone: 'bad' },
};

/**
 * Ajustes › Bolsa y divisas › "Precio al segundo (opcional)". Segunda clave gratuita (Finnhub):
 * no hace falta para nada; si se pone, el precio de las acciones de EE. UU. y de las divisas se mueve al segundo.
 */
export function FinnhubKeyCard() {
  const key = useKeys((s) => s.finnhub);
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <div>
        <h4 className="text-sm font-semibold">Precio al segundo (opcional)</h4>
        <p className="mt-0.5 text-sm text-muted">
          Con una segunda clave gratuita, el precio de las acciones de EE. UU. y de las divisas se mueve en directo, sin esperar al minuto
          siguiente. Si no la pones, todo sigue funcionando igual.
        </p>
      </div>
      {key && !editing ? <Connected onChange={() => setEditing(true)} /> : <Form onDone={() => setEditing(false)} canCancel={!!key} />}
    </div>
  );
}

function Connected({ onChange }: { onChange: () => void }) {
  const key = useKeys((s) => s.finnhub);
  const setKey = useKeys((s) => s.setFinnhub);
  const clear = useKeys((s) => s.clearFinnhub);
  const status = useFinnhubStatus();
  const show = useToast((s) => s.show);
  const st = STATUS_TEXT[status];
  const dot = { ok: 'bg-up', muted: 'bg-muted', warn: 'bg-warn', bad: 'bg-down' }[st.tone];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium">Clave de Finnhub</span>
        <span className="num text-muted">{maskKey(key)}</span>
      </div>
      <p className="flex items-start gap-2 text-sm" role="status">
        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${dot}`} aria-hidden />
        <span className={st.tone === 'bad' ? 'text-down' : ''}>{st.text}</span>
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
            show('Clave de Finnhub quitada: el precio vuelve a ser cada minuto', { label: 'Deshacer', run: () => setKey(prev) });
          }}
          className="min-h-10 rounded-xl border border-border px-4 text-sm font-medium"
        >
          Quitar clave
        </button>
      </div>
    </div>
  );
}

function Form({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const setKey = useKeys((s) => s.setFinnhub);
  const show = useToast((s) => s.show);
  // La tarjeta puede estar a la vez en el gráfico y en Ajustes: id único por instancia.
  const inputId = useId();
  const [value, setValue] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'testing' | 'error'; msg?: string }>({ kind: 'idle' });

  async function test() {
    const k = value.trim();
    if (!k) {
      setState({ kind: 'error', msg: 'Pega primero tu clave en el recuadro.' });
      return;
    }
    setState({ kind: 'testing' });
    const r = await testFinnhubKey(k);
    if (r === 'ok') {
      setKey(k);
      setValue('');
      setState({ kind: 'idle' });
      show('Clave correcta: las acciones de EE. UU. y las divisas tendrán precio al segundo con su mercado abierto.');
      onDone();
      return;
    }
    setState({
      kind: 'error',
      msg:
        r === 'invalid'
          ? 'Esa clave no funciona. Revisa que la hayas copiado entera, sin espacios.'
          : r === 'limit'
            ? 'Finnhub dice que se han hecho demasiadas consultas seguidas. Prueba otra vez en un minuto.'
            : 'No se ha podido comprobar (¿sin conexión?). Prueba otra vez en un momento.',
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5 text-sm">
        <li>
          1. Abre{' '}
          <a href={REGISTER_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">
            finnhub.io
          </a>{' '}
          <span className="text-muted">(otra pestaña)</span>.
        </li>
        <li>2. Crea una cuenta gratis.</li>
        <li>
          3. Copia la clave que aparece en tu{' '}
          <a href={DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">
            panel
          </a>
          .
        </li>
        <li>4. Pégala aquí y pulsa «Probar y guardar».</li>
      </ol>
      <label htmlFor={inputId} className="sr-only">
        Tu clave de Finnhub
      </label>
      <input
        id={inputId}
        type="password"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void test();
        }}
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder="Pega tu clave de Finnhub"
        className="min-h-11 rounded-xl border border-border bg-bg px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
      />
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
      <p className="text-xs text-muted">
        La clave se guarda solo en este dispositivo y se envía directamente a Finnhub. Sirve para acciones y fondos
        de EE. UU. y para divisas. En divisas no hay una bolsa central: el precio al segundo es el de un
        proveedor (OANDA) y puede diferir un poquito del de las velas ya cerradas.
      </p>
    </div>
  );
}

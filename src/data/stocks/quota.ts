/**
 * Consultas de Twelve Data (plan gratuito): 8 por minuto y 800 al día (se reinician a las 00:00 UTC).
 * El proveedor no dice cuántas quedan en cada respuesta, así que se cuentan aquí (por dispositivo;
 * si otro dispositivo usa la misma clave, el número es aproximado: manda el error 429 del servidor).
 * Se guarda en localStorage para que todas las pestañas compartan la cuenta.
 */

export const PER_MINUTE = 8;
export const PER_DAY = 800;
/** Consultas que se guardan para abrir gráficos (el sondeo no las gasta). */
export const RESERVE = 100;
export const MIN_POLL_MS = 60_000;

const KEY = 'cvt:td-quota';

export interface QuotaRecord {
  /** Día UTC (YYYY-MM-DD) de `used`. */
  day: string;
  used: number;
  /** Momentos (ms) de las consultas del último minuto. */
  recent: number[];
  /** Límite diario agotado según el servidor (hasta las 00:00 UTC). */
  dayBlocked: boolean;
  /** Límite por minuto agotado según el servidor: no pedir hasta este momento (ms). */
  minuteBlockedUntil: number;
}

export interface QuotaStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function msToUtcMidnight(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now;
}

export type SpendCheck = { ok: true } | { ok: false; reason: 'minute' | 'day'; waitMs: number };

export class Quota {
  constructor(
    /** undefined = localStorage del navegador (resuelto al usarlo, no al cargar el módulo). */
    private readonly store?: QuotaStore | null,
    private readonly now: () => number = Date.now,
  ) {}

  private get s(): QuotaStore | null {
    if (this.store !== undefined) return this.store;
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  private read(): QuotaRecord {
    const t = this.now();
    let r: QuotaRecord | null = null;
    try {
      const raw = this.s?.getItem(KEY);
      if (raw) r = JSON.parse(raw) as QuotaRecord;
    } catch {
      r = null;
    }
    const day = utcDay(t);
    if (!r || r.day !== day) r = { day, used: 0, recent: [], dayBlocked: false, minuteBlockedUntil: 0 };
    r.recent = (r.recent ?? []).filter((x) => t - x < 60_000);
    return r;
  }

  private write(r: QuotaRecord) {
    try {
      this.s?.setItem(KEY, JSON.stringify(r));
    } catch {
      /* almacenamiento bloqueado: se cuenta solo en esta sesión */
    }
  }

  /** ¿Se puede hacer una consulta ahora? Si no, cuánto esperar. */
  check(): SpendCheck {
    const t = this.now();
    const r = this.read();
    if (r.dayBlocked || r.used >= PER_DAY) return { ok: false, reason: 'day', waitMs: msToUtcMidnight(t) };
    if (r.minuteBlockedUntil > t) return { ok: false, reason: 'minute', waitMs: r.minuteBlockedUntil - t };
    if (r.recent.length >= PER_MINUTE) return { ok: false, reason: 'minute', waitMs: 60_000 - (t - r.recent[0]) + 50 };
    return { ok: true };
  }

  /** Apunta una consulta (antes de hacerla: dos peticiones a la vez no pasan las dos el límite). Devuelve su marca. */
  spend(): number {
    const r = this.read();
    const at = this.now();
    r.used++;
    r.recent.push(at);
    this.write(r);
    return at;
  }

  /** Devuelve una consulta reservada que no llegó al servidor (sin red). */
  refund(at: number) {
    const r = this.read();
    const i = r.recent.lastIndexOf(at);
    if (i < 0) return; // ya caducó del minuto o cambió el día: nada que devolver
    r.recent.splice(i, 1);
    r.used = Math.max(0, r.used - 1);
    this.write(r);
  }

  /** El servidor dijo 429: límite del minuto o del día. */
  serverLimit(kind: 'minute' | 'day') {
    const r = this.read();
    const t = this.now();
    if (kind === 'day') r.dayBlocked = true;
    else r.minuteBlockedUntil = t + (60_000 - (t % 60_000)) + 500; // hasta el minuto siguiente
    this.write(r);
  }

  /** Corrige el contador con el uso real (p. ej. de `/api_usage`). */
  sync(usedToday: number) {
    const r = this.read();
    r.used = Math.max(0, usedToday);
    this.write(r);
  }

  used(): number {
    return this.read().used;
  }

  remaining(): number {
    const r = this.read();
    return r.dayBlocked ? 0 : Math.max(0, PER_DAY - r.used);
  }

  /**
   * Cada cuánto se puede sondear para no gastar más de lo que queda hasta las 00:00 UTC
   * (dejando la reserva para abrir gráficos). null = no sondear (se acabaron las de sobra).
   */
  pollIntervalMs(): number | null {
    const spare = this.remaining() - RESERVE;
    if (spare <= 0) return null;
    return Math.max(MIN_POLL_MS, Math.ceil(msToUtcMidnight(this.now()) / spare));
  }
}

/** Contador compartido de la app. */
export const tdQuota = new Quota();

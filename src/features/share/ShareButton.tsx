import { useState } from 'react';
import { activeChart } from '../../chart/activeChart';
import { useToast } from '../../ui/toast';
import { canvasToBlob, composeShareImage, shareFileName, type ShareText } from './shareImage';

/**
 * Compartir el gráfico: imagen (con precio, fecha, fuente y aviso) y enlace a este mismo gráfico.
 * En el móvil abre el menú de compartir del sistema; donde no se puede, descarga la imagen y copia el enlace.
 */
export function ShareButton({ text }: { text: Omit<ShareText, 'footer'> & { source: string | null } }) {
  const show = useToast((s) => s.show);
  const [busy, setBusy] = useState(false);

  async function share() {
    const shot = activeChart()?.screenshot();
    if (!shot) {
      show('Aún no hay gráfico que compartir.');
      return;
    }
    setBusy(true);
    try {
      const css = getComputedStyle(document.documentElement);
      const image = composeShareImage(
        shot.canvas,
        {
          ...text,
          // La hora en la que se comparte (la captura es de ese momento).
          subtitle: `${text.subtitle} · ${new Date().toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
          footer: `CandleViewTrade${text.source ? ` · Datos: ${text.source}` : ''} · Gráfico: TradingView Lightweight Charts™ · Solo información: no es asesoramiento financiero.`,
        },
        { bg: shot.bg, text: shot.text, muted: shot.muted, up: css.getPropertyValue('--up').trim(), down: css.getPropertyValue('--down').trim() },
        window.devicePixelRatio || 1,
      );
      const blob = await canvasToBlob(image);
      const url = location.href;
      const name = shareFileName(text.title);
      const file = blob ? new File([blob], name, { type: 'image/png' }) : null;
      const message = `${text.title} · ${text.subtitle}`;

      if (file && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: text.title, text: `${message}\n${url}` });
        } catch (e) {
          // Cancelar el menú de compartir no es un error.
          if ((e as DOMException)?.name !== 'AbortError') throw e;
        }
        return;
      }
      // Escritorio y navegadores sin compartir archivos: descargar la imagen y copiar el enlace.
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      }
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        /* sin permiso de portapapeles: basta con la imagen */
      }
      show(blob ? (copied ? 'Imagen descargada y enlace copiado.' : 'Imagen descargada.') : copied ? 'Enlace copiado.' : 'No se ha podido compartir.');
    } catch {
      show('No se ha podido compartir el gráfico.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      disabled={busy}
      title="Compartir el gráfico"
      aria-label="Compartir el gráfico"
      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:text-text disabled:opacity-50 md:size-9"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
        <path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" />
      </svg>
    </button>
  );
}

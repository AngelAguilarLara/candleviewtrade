import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App';
import { initRouter } from './app/router';
import { initTheme } from './app/theme';
import { initInstall } from './app/pwa';
import { useAppStore } from './state/appStore';
import { restoreWatchCache } from './data/markets';

// Tema y paleta antes de pintar (sin parpadeo de colores).
initTheme();
initInstall();
// Últimos precios de los favoritos guardados en el dispositivo (se ven al instante, también sin red).
void restoreWatchCache();

// Ruta inicial antes del primer render: sin enlace, se abre el último gráfico usado.
const { symbol, timeframe } = useAppStore.getState();
initRouter({ view: 'chart', exchange: 'BINANCE', symbol, tf: timeframe });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

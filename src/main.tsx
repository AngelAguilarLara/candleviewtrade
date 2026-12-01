import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App';
import { initRouter } from './app/router';
import { useAppStore } from './state/appStore';

// Ruta inicial antes del primer render: sin enlace, se abre el último gráfico usado.
const { symbol, timeframe } = useAppStore.getState();
initRouter({ view: 'chart', exchange: 'BINANCE', symbol, tf: timeframe });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

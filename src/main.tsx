import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { initPWACapture } from './hooks/usePWAInstall.ts';
import './index.css';

// Capture beforeinstallprompt & register service worker before React mounts
initPWACapture();

createRoot(document.getElementById('root')!).render(<App />);

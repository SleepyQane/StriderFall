import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initCrazyGames } from './game/crazygames';

// Wait for SDK initialization so the Data Module is ready before loading player progress.
async function startApp(): Promise<void> {
  await initCrazyGames();
  createRoot(document.getElementById('root')!).render(<App />);
}

void startApp();

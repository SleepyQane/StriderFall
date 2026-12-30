import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initCrazyGames } from './game/crazygames';

// Start SDK initialization before the player reaches the first playable run.
void initCrazyGames();

createRoot(document.getElementById('root')!).render(<App />);

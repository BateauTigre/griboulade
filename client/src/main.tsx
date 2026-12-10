import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(<App />);

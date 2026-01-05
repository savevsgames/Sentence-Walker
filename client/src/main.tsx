import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

console.log('main.tsx: Script loaded');

const rootElement = document.getElementById('root');
console.log('main.tsx: Root element:', rootElement);

if (rootElement) {
  console.log('main.tsx: Creating React root');
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  console.log('main.tsx: React rendered');
} else {
  console.error('main.tsx: Root element not found!');
}

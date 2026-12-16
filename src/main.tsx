import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AdultAuthProvider } from './components/AdultAuthContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AdultAuthProvider>
      <App />
    </AdultAuthProvider>
  </ErrorBoundary>
);

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { lang, onLangChange } from './i18n';
import './styles.css';

/** При смене языка приложение перемонтируется целиком — все тексты и форматы пересчитываются */
function Root() {
  const [l, setL] = useState(lang());
  useEffect(() => onLangChange(setL), []);
  return <App key={l} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

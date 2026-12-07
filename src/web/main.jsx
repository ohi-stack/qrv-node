import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Wallet from './Wallet.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/^\/wallet\/?$/.test(window.location.pathname) ? <Wallet /> : <App />}
  </React.StrictMode>
);

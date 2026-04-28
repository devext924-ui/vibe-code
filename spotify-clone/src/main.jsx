import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { PlayerProvider } from './context/PlayerContext.jsx';
import { registerOfflineShell } from './services/offline.js';
import './styles/variables.css';
import './styles/global.css';

registerOfflineShell();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <PlayerProvider>
        <App />
      </PlayerProvider>
    </BrowserRouter>
  </React.StrictMode>
);

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import type { InitialSsrState } from './types/ssr';

export function renderApp(initialState: InitialSsrState): string {
  return renderToString(
    <StrictMode>
      <App initialState={initialState} />
    </StrictMode>,
  );
}

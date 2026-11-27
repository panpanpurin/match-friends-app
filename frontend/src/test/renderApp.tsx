import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../app/App';
import { Providers } from '../app/Providers';
import { createQueryClient } from '../app/queryClient';

/** Renders the whole app at a URL, so tests cover routing, guards and data together. */
export function renderApp(path: string) {
  render(
    <Providers client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </Providers>,
  );
  return userEvent.setup();
}

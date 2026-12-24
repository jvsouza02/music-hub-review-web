import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { withBasePath } from '@/lib/app-path';

import { LogoutButton } from './logout-button';

const { refreshMock, replaceMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  replaceMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
}));

const csrfToken = 'test-csrf-token';
const fetchMock = vi.fn();

function createResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(payload),
  } as unknown as Response;
}

function renderLogoutButton(onLoggedOut?: () => void) {
  return render(<LogoutButton csrfToken={csrfToken} onLoggedOut={onLoggedOut} />);
}

describe('LogoutButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the CSRF token and redirects after a successful logout', async () => {
    fetchMock.mockResolvedValue(createResponse({ message: 'Sessão encerrada' }));
    const onLoggedOut = vi.fn();

    renderLogoutButton(onLoggedOut);
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => {
      expect(onLoggedOut).toHaveBeenCalledOnce();
      expect(replaceMock).toHaveBeenCalledWith('/login');
      expect(refreshMock).toHaveBeenCalledOnce();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      withBasePath('/api/auth/logout'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: '{}',
      }),
    );
  });

  it('shows the API message when logout fails with a valid message payload', async () => {
    fetchMock.mockResolvedValue(
      createResponse({ message: 'A sessão não pôde ser encerrada.' }, 401),
    );

    renderLogoutButton();
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A sessão não pôde ser encerrada.');
    expect(replaceMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('shows a generic error when the response payload has no string message', async () => {
    fetchMock.mockResolvedValue(createResponse({ error: 'Unauthorized' }));

    renderLogoutButton();
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível encerrar a sessão.',
    );
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('shows a generic error when the response body is not valid JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new Error('Invalid JSON')),
    } as unknown as Response);

    renderLogoutButton();
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível encerrar a sessão.',
    );
  });

  it('shows a connection error when the request rejects', async () => {
    fetchMock.mockRejectedValue(new Error('Network unavailable'));

    renderLogoutButton();
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao serviço.',
    );
    expect(replaceMock).not.toHaveBeenCalled();
  });
});

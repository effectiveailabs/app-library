import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { act, render, screen } from '@testing-library/react';
import { router } from '../router';

// Render through the router, as the app does, so pages can use the
// design system's `<Link href>` and the router's hooks.
function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

test('renders the scaffold title', async () => {
  renderWithProviders();
  expect(
    await screen.findByRole('heading', {
      name: `Filings and Rate Watch`,
    }),
  ).toBeInTheDocument();
});

test('shows the not-found page for an address no route matches', async () => {
  renderWithProviders();
  // The router is shared across tests; navigate once it is mounted.
  await act(() => router.history.push(`${import.meta.env.BASE_URL}no-such-page`));
  expect(await screen.findByRole('group', { name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute(
    'href',
    import.meta.env.BASE_URL,
  );
});

import '@testing-library/jest-dom/vitest';

// jsdom has no ResizeObserver; design system pages and the router's scroll
// restoration measure elements with it.
globalThis.ResizeObserver ??= class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
};

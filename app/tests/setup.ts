import { vi } from "vitest";

// These service tests assert English copy; use an explicit English URL now that
// locale initialization follows the URL rather than the browser language.
window.history.replaceState({}, "", "/en/");

const createLocalStorageMock = () => {
  let store: Record<string, string> = {};

  return {
    getItem: vi.fn((key: string) => {
      return store[key] ?? null;
    }),

    setItem: vi.fn((key: string, value: string) => {
      store[key] = String(value);
    }),

    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),

    clear: vi.fn(() => {
      store = {};
    }),
  };
};

Object.defineProperty(globalThis, "localStorage", {
  value: createLocalStorageMock(),
  writable: true,
});

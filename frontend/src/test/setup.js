import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

const values = new Map();
vi.stubGlobal('localStorage', {
  clear: () => values.clear(),
  getItem: (key) => values.get(String(key)) ?? null,
  setItem: (key, value) => values.set(String(key), String(value)),
  removeItem: (key) => values.delete(String(key)),
  key: (index) => Array.from(values.keys())[index] ?? null,
  get length() { return values.size; },
});

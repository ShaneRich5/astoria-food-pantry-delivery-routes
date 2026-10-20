import type { StorageAdapter } from "./adapter";

/**
 * Not implemented. Delivery *records* already load from Google Sheets
 * (services/googleSheets.ts → /api/deliveries); this adapter is for the
 * other direction — persisting the working plan (routes, settings) to a
 * sheet instead of localStorage, which needs `saveRoutes` to write back
 * first. Until then `getStorageAdapter()` in ./index.ts stays on
 * localStorage.
 */
export const googleSheetsAdapter: StorageAdapter = {
  async load() {
    throw new Error("googleSheetsAdapter is not implemented yet");
  },

  async save() {
    throw new Error("googleSheetsAdapter is not implemented yet");
  },
};

import type { StorageAdapter } from "./adapter";

/**
 * Not implemented yet — services/googleSheets.ts is still a mock data
 * source. Swap `getStorageAdapter()` in ./index.ts to this once
 * loadDeliveries/saveRoutes talk to a real spreadsheet.
 */
export const googleSheetsAdapter: StorageAdapter = {
  async load() {
    throw new Error("googleSheetsAdapter is not implemented yet");
  },

  async save() {
    throw new Error("googleSheetsAdapter is not implemented yet");
  },
};

/**
 * Opening and saving Google Sheets is hidden while the pantry decides how
 * delivery data should be managed; set NEXT_PUBLIC_ENABLE_GOOGLE_SHEETS=true
 * to bring it back.
 */
export const GOOGLE_SHEETS_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_GOOGLE_SHEETS === "true";

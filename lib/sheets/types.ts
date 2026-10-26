import type { Delivery, Route } from "@/lib/types";

/**
 * A problem with one row of the delivery sheet. `error` rows were skipped;
 * `warning` rows were loaded but deserve a second look (e.g. the address
 * only matched at street level, so the pin may be a few doors off).
 */
export interface SheetIssue {
  /** 1-based sheet row number, matching what staff see in Google Sheets. */
  row: number;
  severity: "error" | "warning";
  message: string;
}

/**
 * The tab a plan was loaded from, as it was when loaded. Saving back
 * rebuilds the tab from this: it keeps each delivery's original row (so
 * columns the planner doesn't read survive) and the rows it left out.
 */
export interface SheetSnapshot {
  spreadsheetId: string;
  spreadsheetTitle: string;
  gid: number;
  tabTitle: string;
  /** Changes whenever the tab's contents do; overwriting checks it so
   * nobody's edits in Google Sheets are silently replaced. */
  version: string;
  /** Sheet row number of `header`; data rows follow it. */
  headerRow: number;
  header: unknown[];
  /** Every row below the header, in order, as raw cell values. */
  rows: unknown[][];
  /**
   * Rows the planner didn't load — backup-route copies, inactive
   * households, rows with problems. Saving writes them back unchanged.
   */
  keptRows: number[];
}

export interface DeliveryLoadResult {
  /**
   * "sample" means no sheet is connected and mock data was used; "local"
   * means data/deliveries.local.json (development only).
   */
  source: "sheet" | "local" | "sample";
  /**
   * Which data set this is, saved with a plan so a plan made for one data
   * set isn't reopened against another: "sheet:<id>:<gid>", "mock" for the
   * sample data, or "local:<content hash>".
   */
  dataSet: string;
  deliveries: Delivery[];
  /** Walker/Biker routes already filled in on the sheet. */
  routes: Route[];
  /** Loaded deliveries not on any of `routes`. */
  unassigned: Delivery[];
  issues: SheetIssue[];
  /** Rows with the Active column set to FALSE, left out on purpose. */
  skippedInactive: number;
  /** Backup-route copies of households already on another route. */
  skippedBackups: number;
  sheet?: SheetSnapshot;
}

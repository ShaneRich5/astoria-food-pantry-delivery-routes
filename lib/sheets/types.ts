import type { Delivery } from "@/lib/types";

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

export interface DeliveryLoadResult {
  /**
   * "sample" means Google Sheets isn't configured and mock data was used;
   * "local" means data/deliveries.local.json (development only).
   */
  source: "sheet" | "local" | "sample";
  /**
   * Which data set this is, saved with a plan so a plan made for one data
   * set isn't reopened against another: "sheet", "mock" for the sample
   * data, or "local:<content hash>".
   */
  dataSet: string;
  deliveries: Delivery[];
  issues: SheetIssue[];
  /** Rows with the Active column set to FALSE, left out on purpose. */
  skippedInactive: number;
  /** Set when the sheet couldn't be read at all; `deliveries` is empty. */
  error?: string;
}

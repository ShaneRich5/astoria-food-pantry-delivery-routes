import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintRoutes } from "@/components/pages/print-routes";
import "./route-sheets.css";

export const metadata: Metadata = {
  title: "Print route sheets — Astoria Food Pantry",
};

export default function PrintRoutesPage() {
  return (
    // PrintRoutes reads ?route= with useSearchParams.
    <Suspense>
      <PrintRoutes />
    </Suspense>
  );
}

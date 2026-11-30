import type { Metadata } from "next";
import { Suspense } from "react";
import { ShareRoute } from "@/components/pages/share-route";

export const metadata: Metadata = {
  title: "Share a route — Astoria Food Pantry",
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    // ShareRoute reads ?route= with useSearchParams.
    <Suspense>
      <ShareRoute />
    </Suspense>
  );
}

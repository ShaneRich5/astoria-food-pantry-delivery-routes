import type { ReactNode } from "react";
import type { ContactMethod, Route } from "@/lib/types";

interface RouteDetailTablePageProps {
  route: Route;
}

const CONTACT_LABELS: Record<ContactMethod, string> = {
  call: "Call",
  text: "Text",
  either: "Either",
};

function splitLanguages(language: string | undefined): string[] {
  return (language ?? "")
    .split(",")
    .map((l) => l.trim())
    .filter(Boolean);
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-zinc-200 px-2 py-0.5 text-xs leading-tight">
      {children}
    </span>
  );
}

const CELL = "border border-zinc-400 px-2 py-1.5 align-top";

export function RouteDetailTablePage({ route }: RouteDetailTablePageProps) {
  return (
    <section className="print-page flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">
        <span
          className="h-4 w-4 shrink-0 rounded-sm"
          style={{ backgroundColor: route.color }}
          aria-hidden
        />
        {route.name} Route
      </h2>

      <table className="w-full table-fixed border-collapse text-left text-sm">
        <colgroup>
          <col className="w-[4%]" />
          <col className="w-[13%]" />
          <col className="w-[19%]" />
          <col className="w-[14%]" />
          <col />
          <col className="w-[9%]" />
          <col className="w-[11%]" />
        </colgroup>
        <thead>
          <tr className="font-semibold">
            <th className={CELL}>#</th>
            <th className={CELL}>Name</th>
            <th className={CELL}>Address + Unit</th>
            <th className={CELL}>Phone Number(s)</th>
            <th className={CELL}>Delivery Instructions</th>
            <th className={CELL}>Call or Text?</th>
            <th className={CELL}>Language(s)</th>
          </tr>
        </thead>
        <tbody>
          {route.stops.map((stop) => {
            const d = stop.delivery;
            const phones = [d.phone, d.altPhone].filter(Boolean) as string[];
            return (
              <tr key={d.id} className="break-inside-avoid">
                <td className={`${CELL} text-center`}>{stop.order}</td>
                <td className={CELL}>{d.recipientName || "Unnamed"}</td>
                <td className={CELL}>
                  {d.address || "No address"}
                  {d.unit && <div>{d.unit}</div>}
                </td>
                <td className={CELL}>
                  {phones.map((phone) => (
                    <div key={phone}>
                      <a href={`tel:${phone}`}>{phone}</a>
                    </div>
                  ))}
                </td>
                <td className={CELL}>
                  {d.deliveryInstructions}
                  {d.notes && (
                    <div className="mt-1 text-zinc-600">Note: {d.notes}</div>
                  )}
                </td>
                <td className={CELL}>
                  <Pill>
                    {d.contactMethod
                      ? CONTACT_LABELS[d.contactMethod]
                      : "Unknown"}
                  </Pill>
                </td>
                <td className={CELL}>
                  <div className="flex flex-wrap gap-1">
                    {splitLanguages(d.language).map((language) => (
                      <Pill key={language}>{language}</Pill>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

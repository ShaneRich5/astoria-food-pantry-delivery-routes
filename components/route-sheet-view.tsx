import type { ReactNode } from "react";
import { CONTACT_LABELS, type RouteSheet } from "@/lib/route-sheet";

interface RouteSheetViewProps {
  sheet: RouteSheet;
  /** Shown in the header, e.g. "Printed Nov 29, 2026". */
  dateLabel?: string;
  map?: ReactNode;
}

const CELL = "border border-zinc-500 px-2 py-1.5 align-top";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * One group's route as a black-and-white friendly sheet: a header with the
 * group's name, mode and totals, then one table row per stop in order.
 * Long routes flow onto more pages; the table header repeats on each.
 */
export function RouteSheetView({ sheet, dateLabel, map }: RouteSheetViewProps) {
  return (
    <section
      className="route-sheet"
      aria-labelledby={`route-sheet-${sheet.id}`}
      data-route-id={sheet.id}
    >
      <header className="mb-3 flex items-start justify-between gap-4 border-b-2 border-black pb-2">
        <div>
          <h2
            id={`route-sheet-${sheet.id}`}
            className="flex items-center gap-2 text-2xl font-bold"
          >
            <span
              className="h-4 w-4 shrink-0 rounded-sm border border-black"
              style={{ backgroundColor: sheet.color }}
              aria-hidden
            />
            {sheet.name}
          </h2>
          <p className="mt-1 text-base font-semibold">
            {sheet.modeLabel} · {plural(sheet.stopCount, "stop")} ·{" "}
            {plural(sheet.bagTotal, "bag")}
            {sheet.distanceLabel && <> · {sheet.distanceLabel}</>}
          </p>
          <p className="text-sm">
            Start: {sheet.start.name}, {sheet.start.address}
          </p>
          {sheet.returnTo && (
            <p className="text-sm font-semibold">
              End: bring the cart back to {sheet.returnTo.name}
            </p>
          )}
        </div>
        {dateLabel && <p className="shrink-0 text-sm">{dateLabel}</p>}
      </header>

      {map}

      <table className="w-full table-fixed border-collapse text-left text-sm leading-snug">
        <colgroup>
          <col className="w-[6%]" />
          <col className="w-[27%]" />
          <col className="w-[27%]" />
          <col />
          <col className="w-[8%]" />
        </colgroup>
        <thead>
          {/* The header repeats on every printed page, so a loose page
              still says which route it belongs to. */}
          <tr>
            <th
              colSpan={5}
              className="border-0 px-0 pb-1 text-left text-xs font-normal"
            >
              {sheet.name} · {sheet.modeLabel}
            </th>
          </tr>
          <tr className="bg-zinc-100 font-semibold">
            <th className={CELL}>#</th>
            <th className={CELL}>Address</th>
            <th className={CELL}>Recipient</th>
            <th className={CELL}>Instructions</th>
            <th className={`${CELL} text-center`}>Done</th>
          </tr>
        </thead>
        <tbody>
          {sheet.stops.map((stop) => (
            <tr key={stop.number} className="route-sheet-row">
              <td className={`${CELL} text-center text-base font-bold`}>
                {stop.number}
              </td>
              <td className={`${CELL} break-words`}>
                <span className="font-semibold">{stop.address}</span>
                {stop.unit && <div>{stop.unit}</div>}
              </td>
              <td className={`${CELL} break-words`}>
                <div className="font-semibold">{stop.recipientName}</div>
                {stop.phones.map((phone) => (
                  <div key={phone}>{phone}</div>
                ))}
                {(stop.contactMethod || stop.languages.length > 0) && (
                  <div className="text-xs">
                    {[
                      stop.contactMethod && CONTACT_LABELS[stop.contactMethod],
                      stop.languages.join(", "),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </td>
              <td className={`${CELL} break-words`}>
                {stop.deliveryInstructions}
                {stop.notes && (
                  <div className={stop.deliveryInstructions ? "mt-1" : ""}>
                    <span className="font-semibold">Note:</span> {stop.notes}
                  </div>
                )}
              </td>
              <td className={CELL}>
                <span
                  className="mx-auto block h-5 w-5 border-2 border-black"
                  aria-hidden
                />
              </td>
            </tr>
          ))}
          {sheet.returnTo && (
            <tr className="route-sheet-row">
              <td className={`${CELL} text-center text-base font-bold`}>↩</td>
              <td className={`${CELL} break-words`} colSpan={3}>
                <span className="font-semibold">
                  Back to {sheet.returnTo.name}
                </span>
                , {sheet.returnTo.address}: return the cart
              </td>
              <td className={CELL}>
                <span
                  className="mx-auto block h-5 w-5 border-2 border-black"
                  aria-hidden
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="route-sheet-row mt-2 text-sm font-semibold">
        Total: {plural(sheet.stopCount, "stop")},{" "}
        {plural(sheet.bagTotal, "bag")}
      </p>
    </section>
  );
}

import type { RouteSheet } from "@/lib/route-sheet";
import { CONTACT_LABELS } from "@/lib/route-sheet";
import {
  navigationLinks,
  returnLine,
  snapshotNotice,
  summaryLine,
} from "@/lib/share-route";

interface SharedRouteViewProps {
  /** Already minimized for sharing (see minimizeSheet). */
  sheet: RouteSheet;
  createdAt: Date;
}

/**
 * The read-only, phone-sized route a volunteer gets: stops in order with
 * directions links. Mirrors the shared file (routeSheetToHtml) so the
 * organizer previews exactly what they send.
 */
export function SharedRouteView({ sheet, createdAt }: SharedRouteViewProps) {
  return (
    <article
      className="w-full max-w-md rounded-lg border border-zinc-300 bg-white p-4 text-zinc-900 shadow-sm"
      aria-label={`${sheet.name} route preview`}
    >
      <h2 className="text-2xl font-bold">{sheet.name}</h2>
      <p>{summaryLine(sheet)}</p>
      <p className="text-sm">
        Start: {sheet.start.name}, {sheet.start.address}
      </p>
      {sheet.returnTo && (
        <p className="text-sm font-semibold">{returnLine(sheet.returnTo)}</p>
      )}
      <p
        role="note"
        className="my-3 rounded border border-amber-600 bg-amber-50 px-3 py-2 text-sm"
      >
        {snapshotNotice(createdAt)}
      </p>
      <ol>
        {sheet.stops.map((stop) => {
          const links = navigationLinks(stop, sheet.type);
          return (
            <li
              key={stop.number}
              className="flex gap-3 border-t border-zinc-300 py-3"
            >
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-zinc-900 font-bold text-white">
                {stop.number}
              </span>
              <div className="min-w-0 flex-1 break-words">
                <p className="font-bold">
                  {stop.address}
                  {stop.unit && (
                    <>
                      <br />
                      {stop.unit}
                    </>
                  )}
                </p>
                <p>
                  {stop.recipientName} · {stop.bags}{" "}
                  {stop.bags === 1 ? "bag" : "bags"}
                </p>
                {stop.phones.length > 0 && (
                  <p>
                    {stop.phones.map((phone, i) => (
                      <span key={phone}>
                        {i > 0 && " / "}
                        <a
                          href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                          className="underline"
                        >
                          {phone}
                        </a>
                      </span>
                    ))}
                    {stop.contactMethod &&
                      ` · ${CONTACT_LABELS[stop.contactMethod]}`}
                  </p>
                )}
                {stop.languages.length > 0 && (
                  <p>Speaks: {stop.languages.join(", ")}</p>
                )}
                {stop.deliveryInstructions && (
                  <p className="mt-1 rounded bg-zinc-100 px-2 py-1">
                    {stop.deliveryInstructions}
                  </p>
                )}
                {stop.notes && (
                  <p className="mt-1 rounded bg-zinc-100 px-2 py-1">
                    <b>Note:</b> {stop.notes}
                  </p>
                )}
                <p className="mt-2 flex gap-2">
                  <a
                    href={links.google}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 rounded border border-zinc-900 py-2 text-center font-semibold"
                  >
                    Google Maps
                  </a>
                  <a
                    href={links.apple}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 rounded border border-zinc-900 py-2 text-center font-semibold"
                  >
                    Apple Maps
                  </a>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

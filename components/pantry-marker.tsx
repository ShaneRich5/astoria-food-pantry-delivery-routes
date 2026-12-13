"use client";

import { DivIcon } from "leaflet";
import { Marker, Popup, Tooltip } from "react-leaflet";
import { PANTRY_COLOR } from "@/lib/colors";
import type { Pantry } from "@/lib/types";

const PIN_SIZE = 40;
// A square rotated 45° reaches half its diagonal below its center.
const PIN_TIP_Y = Math.round(PIN_SIZE / 2 + (PIN_SIZE * Math.SQRT2) / 2);

// Same house pin as the printed map, so the start reads the same on both.
const PANTRY_ICON = new DivIcon({
  className: "",
  html: `<div style="
    width: ${PIN_SIZE}px;
    height: ${PIN_SIZE}px;
    box-sizing: border-box;
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    background: ${PANTRY_COLOR};
    border: 3px solid white;
    box-shadow: 0 2px 6px rgba(0,0,0,0.45);
    display: flex;
    align-items: center;
    justify-content: center;
  "><svg viewBox="0 0 20 20" width="20" height="20" fill="white" style="transform: rotate(45deg)" aria-hidden="true">
    <path d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z" />
  </svg></div>`,
  iconSize: [PIN_SIZE, PIN_TIP_Y],
  iconAnchor: [PIN_SIZE / 2, PIN_TIP_Y],
  popupAnchor: [0, -PIN_TIP_Y],
  tooltipAnchor: [PIN_SIZE / 2, -PIN_TIP_Y + PIN_SIZE / 2],
});

/** Every route starts at the pantry, so it's drawn above the delivery pins. */
export function PantryMarker({ pantry }: { pantry: Pantry }) {
  return (
    <Marker
      position={[pantry.latitude, pantry.longitude]}
      title={`Start at ${pantry.name}`}
      icon={PANTRY_ICON}
      zIndexOffset={1000}
    >
      {/* On hover only: a permanent label covered the routes leaving the
          pantry. */}
      <Tooltip direction="right" opacity={1} className="font-semibold">
        Start: {pantry.name}
      </Tooltip>
      <Popup>
        <strong>{pantry.name}</strong>
        <br />
        {pantry.address}
        <br />
        Every route starts here.
      </Popup>
    </Marker>
  );
}

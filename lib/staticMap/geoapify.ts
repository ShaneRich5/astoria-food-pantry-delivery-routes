export interface StaticMapMarker {
  latitude: number;
  longitude: number;
  label: string;
  color: string;
  /** Draws a large house pin instead of the label; marks the pantry. */
  pantry?: boolean;
}

export interface StaticMapRequest {
  color: string;
  markers: StaticMapMarker[];
  path: [number, number][];
  width: number;
  height: number;
}

const MAX_PATH_POINTS = 400;

/** Evenly thin a long path so the request stays small; always keeps endpoints. */
function thinPath(path: [number, number][]): [number, number][] {
  if (path.length <= MAX_PATH_POINTS) return path;
  const step = (path.length - 1) / (MAX_PATH_POINTS - 1);
  return Array.from(
    { length: MAX_PATH_POINTS },
    (_, i) => path[Math.round(i * step)],
  );
}

/** Build the JSON body for Geoapify's POST /v1/staticmap endpoint. */
export function buildGeoapifyBody(request: StaticMapRequest) {
  return {
    style: "osm-bright",
    width: request.width,
    height: request.height,
    scaleFactor: 2,
    geometries: [
      {
        type: "polyline",
        value: thinPath(request.path).map(([lat, lon]) => ({ lat, lon })),
        linecolor: request.color,
        linewidth: 5,
        lineopacity: 0.85,
      },
    ],
    markers: request.markers.map((m) =>
      m.pantry
        ? {
            lat: m.latitude,
            lon: m.longitude,
            type: "material",
            color: m.color,
            size: "xx-large",
            icon: "home",
            icontype: "awesome",
            iconsize: "large",
            whitecircle: "no",
          }
        : {
            lat: m.latitude,
            lon: m.longitude,
            type: "material",
            color: m.color,
            size: "large",
            text: m.label,
            textsize: "large",
          },
    ),
  };
}

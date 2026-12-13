const paths = {
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 7l-3 7-7 3 3-7 7-3Z",
  undo: "m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-3",
  redo: "m16 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12h3",
  back: "M20 12H4m6-6-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  trash: "M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  addPin: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0ZM12 7v6m-3-3h6",
  route:
    "M7 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm10 14a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0ZM7 5h10a3.5 3.5 0 1 1 0 7H7a3.5 3.5 0 1 0 0 7h10",
  bag: "M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4",
  circleCheck: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-15 0 3 3 6-6",
  tap: "m4 3 5 18 3-7 7-3L4 3Zm8 11 7 7",
  shape: "M4 4h4v4H4zM17 6h4v4h-4zM9 17h4v4H9zM8 6l9 2M6 8l4 9m3 1 6-8",
  box: "M3 7V4h3m5 0h2m5 0h3v3m0 4v2m0 4v3h-3m-5 0h-2m-5 0H3v-3m0-4v-2",
  lasso:
    "M5 14C-1 9 4 3 12 3c13 0 13 13 0 13H9M5 16a2 2 0 1 1 4 0 2 2 0 1 1-4 0Zm2 2c0 4 7 5 10 1",
  move: "M2 12h20M12 2v20M9 5l3-3 3 3m0 14-3 3-3-3M5 9l-3 3 3 3m14 0 3-3-3-3",
  pan: "M7 12V6a1.75 1.75 0 0 1 3.5 0v5-7a1.75 1.75 0 0 1 3.5 0v7-5a1.75 1.75 0 0 1 3.5 0v6-3a1.75 1.75 0 0 1 3.5 0v5a8 8 0 0 1-14.5 5L2 13a1.9 1.9 0 0 1 3-2l2 2",
  sliders:
    "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  rings:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-5 0h.01",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.1",
  grip: "M9 6v.5m6-.5v.5M9 12v.5m6-.5v.5M9 18v.5m6-.5v.5",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  save: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  book: "M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14",
  printer: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17.5 11.5h.5",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  zoom: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2.5 5.5L22 22M7 10h6m-3-3v6",
  upload: "M12 16V3m-5 5 5-5 5 5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5",
  map: "m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zm7-3v15m6 3V6",
  group:
    "M10 17c3-4 6-8 6-10a6 6 0 0 0-12 0c0 2 3 6 6 10ZM8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0Zm8 12c2-2.5 5-6 5-9q0-2-2-3.5M5 17c-5 2-2 5 6 5q4 0 6-1",
  edit: "M14 5 19 10M4 15 16.5 2.5q1.5-1.5 3 0l2 2q1.5 1.5 0 3L9 20l-6 1z",
  review:
    "M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 2h6v4H9zm-1 12 3 3 5-6",
  send: "M21 3 2 10l8 4 4 8 7-19Zm0 0L10 14",
  shield: "m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5zm-4 10 3 3 5-6",
  question:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 2.8m0 3v.15",
  bulb: "M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8zm1 4h4",
  check: "m5 12 5 5L20 7",
};

export function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function PantryBag() {
  return (
    <svg
      aria-hidden="true"
      width="35"
      height="38"
      viewBox="0 0 36 39"
      fill="none"
    >
      <path
        d="M10 15V10a8 8 0 0 1 16 0v5"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M3 12q.2-2 3-2h24q2.8 0 3 2l2 21q0 4-4 4H5q-4 0-4-4Z"
        fill="currentColor"
      />
      <path
        d="M18 31c-4-3-9-6-9-10a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 4-5 7-9 10Z"
        fill="#ffca52"
      />
    </svg>
  );
}

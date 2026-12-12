const paths = {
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

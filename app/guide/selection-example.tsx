"use client";

import { useState } from "react";
import { UNASSIGNED_COLOR } from "@/lib/colors";

const tools = {
  Select: {
    heading: "Pick one pin at a time",
    help: "Tap a pin to pick it. Tap it again to take it out of your selection. This works well for stops on opposite sides of a street.",
    outline: "",
    cursor: [154, 77],
  },
  Lasso: {
    heading: "Draw a loop around nearby pins",
    help: "Press and hold on the map. Trace a loop around the pins with your finger or mouse, then let go. Draw another loop to add more pins.",
    outline:
      "M278 110 C288 69 251 29 204 29 S134 18 115 58 S67 137 112 159 S169 137 203 151 S276 160 278 110Z",
    cursor: [278, 110],
  },
  Polygon: {
    heading: "Follow the edges of a block",
    help: "Tap the map to mark at least three corners. Tap the first corner again or choose Finish to pick the pins inside. Use Start over to redraw the shape.",
    outline: "M133 26 266 47 281 166 80 146Z",
    cursor: [133, 26],
  },
  Box: {
    heading: "Pick a rectangle of stops",
    help: "Press at one corner, drag diagonally to the opposite corner and release. On a computer, you can also hold Shift and drag while in Pan.",
    outline: "M85 32H275V162H85Z",
    cursor: [275, 162],
  },
};

type Tool = keyof typeof tools;
const pins = [
  [145, 68],
  [222, 78],
  [120, 122],
  [236, 129],
  [47, 66],
  [321, 114],
  [330, 35],
];

// A self-contained illustration. It never reads the planner or requests tiles.
function ExampleMap({ tool }: { tool: Tool }) {
  const { outline, cursor } = tools[tool];
  return (
    <svg className="guide-example-map" viewBox="0 0 370 200" aria-hidden="true">
      <rect width="370" height="200" fill="#e9e8de" />
      <g transform="rotate(12 185 100)">
        <path fill="#c2e2bf" d="M-40 87H54V240H-40zM260-60H400V28H260z" />
        <path fill="#bbdfe4" d="M326 260c70-50 0-160 120-204v240Z" />
        <path
          stroke="#fff"
          strokeWidth="10"
          fill="none"
          d="M-40 28H420M-40 87H420M-40 146H420M-40 205H420M54-50V250M125-50V250M260-50V250M327-50V220"
        />
        <path stroke="#fff" strokeWidth="19" d="M190-50V250" />
        <path stroke="#fae3a7" strokeWidth="9" d="M190-50V250" />
        <path stroke="#fff" strokeWidth="8" d="M202 250 430 49" />
      </g>
      {outline && (
        <path
          d={outline}
          fill="#fde047"
          fillOpacity=".28"
          stroke="#172c2a"
          strokeWidth="2"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />
      )}
      {tool === "Polygon" &&
        [
          [133, 26],
          [266, 47],
          [281, 166],
          [80, 146],
        ].map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="5"
            fill="white"
            stroke="#172c2a"
            strokeWidth="2"
          />
        ))}
      {pins.map(([x, y], i) => {
        const picked = i < (tool === "Select" ? 1 : 4);
        return (
          <g key={x} transform={`translate(${x} ${y})`}>
            {picked && <circle r="13.5" fill="#fde047" />}
            <circle r="10.5" fill={picked ? "#111827" : "white"} />
            <circle r="7.5" fill={UNASSIGNED_COLOR} />
            <circle r="4" fill="white" />
          </g>
        );
      })}
      <path
        transform={`translate(${cursor.join(" ")})`}
        fill="#172c2a"
        stroke="white"
        strokeWidth="2"
        strokeLinejoin="round"
        d="m0 0 5 26 6-7 7 11 5-3-7-11 9-2Z"
      />
    </svg>
  );
}

export function SelectionExample() {
  const [active, setActive] = useState<Tool>("Lasso");
  return (
    <div className="guide-example">
      <div
        className="guide-tools"
        role="group"
        aria-label="Compare selection tools"
      >
        {(Object.keys(tools) as Tool[]).map((tool) => (
          <button
            key={tool}
            type="button"
            aria-pressed={active === tool}
            onClick={() => setActive(tool)}
          >
            {tool}
          </button>
        ))}
      </div>
      <div className="guide-demo">
        <ExampleMap tool={active} />
        <div aria-live="polite" aria-atomic="true">
          <h4>{tools[active].heading}</h4>
          <p>{tools[active].help}</p>
          <strong>
            {active === "Select"
              ? "1 delivery picked · 1 bag"
              : "4 deliveries picked · 4 bags"}
          </strong>
        </div>
      </div>
      <div className="guide-print-tools">
        <ExampleMap tool="Lasso" />
        <ul>
          {Object.entries(tools).map(([name, { help }]) => (
            <li key={name}>
              <strong>{name}.</strong> {help}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

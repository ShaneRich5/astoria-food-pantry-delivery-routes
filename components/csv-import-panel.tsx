"use client";

import { useRef } from "react";
import { buildDeliveriesCsvTemplate } from "@/lib/csv-deliveries";

type ImportMode = "add" | "replace";

interface CsvImportPanelProps {
  onImport: (file: File, mode: ImportMode) => void;
}

function downloadTemplate() {
  const blob = new Blob([buildDeliveriesCsvTemplate()], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "deliveries-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function CsvImportPanel({ onImport }: CsvImportPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  // Which button opened the file picker.
  const pendingMode = useRef<ImportMode>("add");

  function chooseFile(mode: ImportMode) {
    if (
      mode === "replace" &&
      !window.confirm(
        "Replace all current deliveries with the ones in a CSV file? Existing routes will be cleared.",
      )
    ) {
      return;
    }
    pendingMode.current = mode;
    fileInput.current?.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Cleared so picking the same file again still fires a change.
    e.target.value = "";
    if (file) onImport(file, pendingMode.current);
  }

  return (
    <section className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Import deliveries
      </h2>
      <p className="text-xs text-zinc-500">
        Fill in the template — one row per delivery, with Name and Address
        required — then import it. Latitude and Longitude are optional; when
        they&apos;re blank the address is looked up.
      </p>
      <button
        type="button"
        onClick={downloadTemplate}
        className="w-full rounded border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"
      >
        Download template
      </button>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => chooseFile("add")}
          className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"
        >
          Add from CSV
        </button>
        <button
          type="button"
          onClick={() => chooseFile("replace")}
          className="flex-1 rounded border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Replace with CSV
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileChange}
        aria-label="CSV file to import"
        className="hidden"
      />
    </section>
  );
}

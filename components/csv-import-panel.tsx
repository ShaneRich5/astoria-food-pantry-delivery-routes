"use client";

import { Icon } from "@/components/pantry-icons";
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
        Use one row per delivery. Include a name and address. Leave latitude and
        longitude blank to look up the address automatically.
      </p>
      <button
        type="button"
        onClick={downloadTemplate}
        className="plan-button w-full"
      >
        <Icon name="save" size={16} />
        Download template
      </button>
      <div className="grid grid-cols-[1fr_1.2fr] gap-2">
        <button
          type="button"
          onClick={() => chooseFile("add")}
          className="plan-button primary !px-1"
        >
          Add from CSV
        </button>
        <button
          type="button"
          onClick={() => chooseFile("replace")}
          className="rounded border border-red-200 px-1 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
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

"use client";

import { useState } from "react";
import type { DragEvent } from "react";

/**
 * Drop-position tracking for a list that rows are dragged into. A row
 * reports the gap nearest the pointer (before it in its top half, after it
 * in its bottom half), so a stop can be dropped between any two rows or
 * after the last one; anywhere else on the list means "at the end".
 *
 * `dropIndex` is that gap, for drawing an insertion line; `onDropAt`
 * receives it when the drop lands.
 */
export function useListDrop(
  rowCount: number,
  onDropAt: (e: DragEvent, gapIndex: number) => void,
) {
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  function gapFor(e: DragEvent<HTMLElement>, rowIndex: number) {
    const box = e.currentTarget.getBoundingClientRect();
    return e.clientY > box.top + box.height / 2 ? rowIndex + 1 : rowIndex;
  }

  function rowProps(rowIndex: number) {
    return {
      onDragOver(e: DragEvent<HTMLElement>) {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        setDropIndex(gapFor(e, rowIndex));
      },
      onDrop(e: DragEvent<HTMLElement>) {
        e.preventDefault();
        e.stopPropagation();
        setDropIndex(null);
        onDropAt(e, gapFor(e, rowIndex));
      },
    };
  }

  const listProps = {
    onDragOver(e: DragEvent<HTMLElement>) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropIndex(rowCount);
    },
    onDrop(e: DragEvent<HTMLElement>) {
      e.preventDefault();
      setDropIndex(null);
      onDropAt(e, rowCount);
    },
    onDragLeave(e: DragEvent<HTMLElement>) {
      // Moving between children also fires dragleave; only clear on exit.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setDropIndex(null);
      }
    },
  };

  return {
    dropIndex,
    rowProps,
    listProps,
    clearDrop: () => setDropIndex(null),
  };
}

/** Classes drawing the insertion line above (or, for the last row, below) a row. */
export function dropLineClass(
  dropIndex: number | null,
  rowIndex: number,
  rowCount: number,
): string {
  if (dropIndex === rowIndex) return "shadow-[inset_0_2px_0_0_#18181b]";
  if (dropIndex === rowCount && rowIndex === rowCount - 1) {
    return "shadow-[inset_0_-2px_0_0_#18181b]";
  }
  return "";
}

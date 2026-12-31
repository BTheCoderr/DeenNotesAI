"use client";

import { useState } from "react";

import { FILE_LIMIT, readAppStoreFile, type Imported } from "@/lib/developer-analytics/csv";

const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function AppStoreImport() {
  const [files, setFiles] = useState<{ name: string; data: Imported }[]>([]);
  const [error, setError] = useState("");

  async function add(list: FileList | null) {
    setError("");
    for (const file of Array.from(list ?? [])) {
      try {
        if (file.size > FILE_LIMIT) throw new Error("That file is too large to be a daily export.");
        const data = readAppStoreFile(await file.text());
        setFiles((prev) => [...prev.filter((row) => row.name !== file.name), { name: file.name, data }]);
      } catch (problem) {
        setError(`${file.name}: ${problem instanceof Error ? problem.message : "It could not be read."}`);
      }
    }
  }

  return (
    <div className="mt-4">
      <label className="block text-sm text-ink">
        Add daily CSV files from App Store Connect
        <input type="file" accept=".csv,text/csv" multiple className="mt-2 block text-sm" onChange={(event) => { void add(event.target.files); event.target.value = ""; }} />
      </label>
      <p className="mt-2 text-sm text-muted">Files are read in this browser. They are not uploaded, and they are gone when you close the page.</p>
      {error ? <p role="alert" className="mt-3 text-sm text-ink">{error}</p> : null}
      {files.map(({ name, data }) => (
        <div key={name} className="mt-5">
          <h3 className="text-sm font-semibold text-ink">{name}</h3>
          <p className="text-sm text-muted">{data.from} to {data.to}{data.skipped ? `. ${data.skipped} rows had no date and were left out` : ""}</p>
          <dl className="mt-1">
            {data.columns.map((column) => (
              <div key={column.name} className="flex justify-between gap-6 border-t border-line py-2 text-sm">
                <dt>{column.name}</dt>
                <dd className="text-right tabular-nums">{column.total !== null ? number(column.total) : `${number(column.range![0])} to ${number(column.range![1])} a day`}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

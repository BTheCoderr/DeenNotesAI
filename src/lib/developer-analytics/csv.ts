/** Reads a file exported from App Store Connect. It is read in the browser and goes nowhere else. */
export type ImportedColumn = { name: string; days: number; total: number | null; /** For rates, which must not be added up. */ range: [number, number] | null };
export type Imported = { from: string; to: string; columns: ImportedColumn[]; skipped: number };

export const FILE_LIMIT = 2_000_000;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function toDay(value: string): string | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(text);
  const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : us ? [us[3].length === 2 ? 2000 + +us[3] : +us[3], +us[1], +us[2]] : [0, 0, 0];
  const date = new Date(Date.UTC(y, m - 1, d));
  return y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}

const toNumber = (value: string | undefined) => {
  const text = (value ?? "").trim().replace(/,(?=\d{3}(\D|$))/g, "");
  return /^-?\d+(\.\d+)?%?$/.test(text) ? Number(text.replace("%", "")) : null;
};

/** Throws a plain sentence when the file is not one it can read. Nothing is filled in or guessed. */
export function readAppStoreFile(text: string): Imported {
  if (text.length > FILE_LIMIT) throw new Error("That file is too large to be a daily export.");
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  const at = rows.findIndex((row) => row[0]?.trim().toLowerCase() === "date" && row.length > 1);
  if (at < 0) throw new Error("There is no Date column, so this does not look like a daily export from App Store Connect.");
  const names = rows[at].slice(1).map((name) => name.trim());
  const days: string[] = [];
  let skipped = 0;
  const values: number[][] = names.map(() => []);
  for (const row of rows.slice(at + 1)) {
    const day = toDay(row[0] ?? "");
    if (!day) { skipped++; continue; }
    days.push(day);
    names.forEach((_, i) => {
      const n = toNumber(row[i + 1]);
      if (n !== null) values[i].push(n);
    });
  }
  if (!days.length) throw new Error("No days could be read from that file.");
  days.sort();
  return {
    from: days[0],
    to: days[days.length - 1],
    skipped,
    columns: names.flatMap((name, i) => {
      if (!name || !values[i].length) return [];
      // Rates and unique devices are true for one day only. Added together they would mean nothing.
      const daily = /rate|average|avg|%|unique|per /i.test(name);
      return [{ name, days: values[i].length, total: daily ? null : values[i].reduce((sum, n) => sum + n, 0), range: daily ? ([Math.min(...values[i]), Math.max(...values[i])] as [number, number]) : null }];
    }),
  };
}

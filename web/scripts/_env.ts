import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Memuat ../.env atau .env bila ada (tanpa dependensi tambahan). Variabel yang sudah ada tidak ditimpa. */
export function loadDotenv() {
  for (const p of [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../.env")]) {
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(#.*)?$/);
      if (m && process.env[m[1]!] === undefined)
        process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
    }
  }
}

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { decodeFrontCoded } from "./frontcode.js";

/**
 * Romanian surface form → lemma, from simplemma 2.0.0's `ro` dictionary.
 * Loaded on the first lookup and kept for the process. Unknown forms come
 * back unchanged. The file is not imported by the English or Spanish path.
 */
let forms: Map<string, string> | undefined;

function dictionary(): Map<string, string> {
  if (forms) return forms;
  const path = join(dirname(fileURLToPath(import.meta.url)), "data", "ro.smfc.gz");
  forms = decodeFrontCoded(gunzipSync(readFileSync(path)));
  return forms;
}

export function lemmatizeRomanian(word: string): string {
  return dictionary().get(word) ?? word;
}

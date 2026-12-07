import { lemmatize as lemmatizeEnglish } from "./english.js";
import { lemmatizeSpanish } from "./spanish.js";

/**
 * Base form of a surface word.
 *
 * `en`, and a missing language, stay on wink-lemmatizer. `es` (any region
 * subtag) uses the bundled Spanish dictionary. Every other language returns
 * the surface form unchanged — Romanian included, until it has its own list.
 * A dictionary with no part of speech picks one lemma when several are valid.
 */
export function lemmatize(word: string, language?: string): string {
  const code = language?.trim().toLowerCase().split(/[-_]/)[0];
  if (code === "es") return lemmatizeSpanish(word);
  if (code === undefined || code === "" || code === "en") return lemmatizeEnglish(word);
  return word;
}

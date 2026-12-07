import { lemmatize as lemmatizeEnglish } from "./english.js";
import { lemmatizeRomanian } from "./romanian.js";
import { lemmatizeSpanish } from "./spanish.js";

/**
 * Base form of a surface word.
 *
 * `en`, and a missing language, stay on wink-lemmatizer. `es` uses the
 * bundled Spanish dictionary. `ro` uses the bundled Romanian dictionary.
 * Every other language returns the surface form unchanged. A dictionary
 * with no part of speech picks one lemma when several are valid.
 */
export function lemmatize(word: string, language?: string): string {
  const code = language?.trim().toLowerCase().split(/[-_]/)[0];
  if (code === "es") return lemmatizeSpanish(word);
  if (code === "ro") return lemmatizeRomanian(word);
  if (code === undefined || code === "" || code === "en") return lemmatizeEnglish(word);
  return word;
}

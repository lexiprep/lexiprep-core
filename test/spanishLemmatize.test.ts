import { describe, expect, it } from "vitest";
import { lemmatize } from "../src/lemmatize/index.js";
import { analyzeBook, countWords } from "../src/analyze/wordCount.js";
import type { Book } from "../src/types.js";

/** Forms simplemma 2.0.0's Spanish dictionary returns. Copied, not "corrected". */
const CASES: [string, string][] = [
  ["hablo", "hablar"],
  ["hablaba", "hablar"],
  ["habló", "hablar"],
  ["hablando", "hablar"],
  ["hablado", "hablar"],
  ["hablas", "habla"],
  ["comí", "comer"],
  ["comiendo", "comer"],
  ["comido", "comer"],
  ["como", "como"],
  ["casa", "casa"],
  ["casas", "casa"],
  ["perro", "perro"],
  ["perros", "perro"],
  ["feliz", "feliz"],
  ["felices", "feliz"],
  ["canción", "canción"],
  ["canciones", "canción"],
];

describe("Spanish lemmatizer", () => {
  it("maps the acceptance forms and leaves an unknown token unchanged", () => {
    for (const [form, lemma] of CASES) {
      expect(lemmatize(form, "es"), form).toBe(lemma);
    }
    expect(lemmatize("xyzzy", "es")).toBe("xyzzy");
  });

  it("accepts a regional Spanish tag and ignores other languages", () => {
    expect(lemmatize("perros", "es-MX")).toBe("perro");
    expect(lemmatize("hablaba", "it")).toBe("hablaba");
    expect(lemmatize("dogs", "en")).toBe("dog");
    expect(lemmatize("dogs")).toBe("dog");
  });

  it("analyzeBook lemmatizes from the book language and keeps accents", () => {
    const book: Book = {
      metadata: { title: "T", language: "es" },
      sections: [
        {
          id: "c0",
          href: "c0.xhtml",
          order: 0,
          text: "Yo hablaba. Ella habló. Las casas y la canción.",
        },
      ],
    };
    const byWord = Object.fromEntries(
      analyzeBook(book, { lemmatize: true }).frequencies.map((f) => [f.word, f.lemma]),
    );
    expect(byWord["hablaba"]).toBe("hablar");
    expect(byWord["habló"]).toBe("hablar");
    expect(byWord["casas"]).toBe("casa");
    expect(byWord["canción"]).toBe("canción");
  });

  it("countWords takes an explicit language", () => {
    expect(countWords("perros perros", { lemmatize: true, language: "es" })[0]).toEqual({
      word: "perros",
      count: 2,
      lemma: "perro",
    });
  });
});

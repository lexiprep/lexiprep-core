import { describe, expect, it } from "vitest";
import { lemmatize } from "../src/lemmatize/index.js";
import { analyzeBook, countWords } from "../src/analyze/wordCount.js";
import type { Book } from "../src/types.js";

/** Forms simplemma 2.0.0's Romanian dictionary returns. Copied, not "corrected". */
const CASES: [string, string][] = [
  ["om", "om"],
  ["omul", "om"],
  ["oameni", "om"],
  ["carte", "carte"],
  ["cartea", "carte"],
  ["cărți", "carte"],
  ["merg", "merge"],
  ["mergea", "merge"],
  ["mergând", "merge"],
];

describe("Romanian lemmatizer", () => {
  it("maps the acceptance forms and leaves an unknown token unchanged", () => {
    for (const [form, lemma] of CASES) {
      expect(lemmatize(form, "ro"), form).toBe(lemma);
    }
    expect(lemmatize("xyzzy", "ro")).toBe("xyzzy");
  });

  it("accepts a regional Romanian tag and leaves Spanish and English alone", () => {
    expect(lemmatize("oameni", "ro-RO")).toBe("om");
    expect(lemmatize("oameni", "ro_RO")).toBe("om");
    expect(lemmatize("oameni", " RO ")).toBe("om");
    expect(lemmatize("perros", "ro")).toBe("perros");
    expect(lemmatize("dogs", "en")).toBe("dog");
    expect(lemmatize("dogs")).toBe("dog");
    expect(lemmatize("cărți", "es")).toBe("cărți");
    // The dictionary is keyed with diacritics. Stripping them is a different word.
    expect(lemmatize("carti", "ro")).toBe("carti");
    expect(lemmatize("mergand", "ro")).toBe("mergand");
  });

  it("does not lemmatize Romanian forms in an English book", () => {
    const book: Book = {
      metadata: { title: "T", language: "en" },
      sections: [
        {
          id: "c0",
          href: "c0.xhtml",
          order: 0,
          text: "The omul mergea past the dogs.",
        },
      ],
    };
    const byWord = Object.fromEntries(
      analyzeBook(book, { lemmatize: true }).frequencies.map((f) => [f.word, f.lemma]),
    );
    expect(byWord["omul"]).toBe("omul");
    expect(byWord["mergea"]).toBe("mergea");
    expect(byWord["dogs"]).toBe("dog");
  });

  it("analyzeBook lemmatizes from the book language and keeps diacritics", () => {
    const book: Book = {
      metadata: { title: "T", language: "ro" },
      sections: [
        {
          id: "c0",
          href: "c0.xhtml",
          order: 0,
          text: "Omul mergea. Oamenii și cărțile. Eu mergând.",
        },
      ],
    };
    const byWord = Object.fromEntries(
      analyzeBook(book, { lemmatize: true }).frequencies.map((f) => [f.word, f.lemma]),
    );
    expect(byWord["omul"]).toBe("om");
    expect(byWord["oamenii"]).toBe("om");
    expect(byWord["cărțile"]).toBe("carte");
    expect(byWord["mergând"]).toBe("merge");
    expect(byWord["și"]).toBe("și");
  });

  it("countWords takes an explicit language", () => {
    expect(countWords("oameni oameni", { lemmatize: true, language: "ro" })[0]).toEqual({
      word: "oameni",
      count: 2,
      lemma: "om",
    });
  });
});

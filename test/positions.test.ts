import { expect, it } from "vitest";
import { cleanText, cleanWithOffsets, readEpubSpine, tokenizeWithSpans } from "../src/index.js";
import { makeEpub } from "./fixtures/makeEpub.js";
import JSZip from "jszip";

it("maps spans through removed pronunciation text and joined hyphens", () => {
  const text = "😀 wolves (wo´lves) geomet-\nric O’Brien";
  const { cleaned, original } = cleanWithOffsets(text);
  expect(cleaned).toBe(cleanText(text));
  const tokens = [...tokenizeWithSpans(cleaned)];
  expect(tokens.map(t => t.word)).toEqual(["wolves", "geometric", "o'brien"]);
  expect(tokens.map(t => text.slice(original(t.start), original(t.end, true))))
    .toEqual(["wolves", "geomet-\nric", "O’Brien"]);
});

it("reports original compressed bytes in spine order", async () => {
  const file = await makeEpub({
    title: "Test", author: "Test",
    chapters: [{ file: "a.xhtml", title: "A", body: "Hello ".repeat(600) }],
  });
  const zip = await JSZip.loadAsync(file);
  const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  const { compressedSizes, book } = await readEpubSpine(bytes);
  expect(compressedSizes).toHaveLength(1);
  expect(compressedSizes[0]).toBeGreaterThan(0);
  expect(compressedSizes[0]).toBeLessThan(book.sections[0]!.text.length);
});

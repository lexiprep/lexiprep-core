import { tokenize, tokenizeWithContext } from "../text/tokenize.js";
import { cleanText } from "../text/clean.js";
import { splitSentences } from "../text/sentences.js";
import { ENGLISH_STOPWORDS } from "../stopwords/english.js";
import { lemmatize } from "../lemmatize/index.js";
import type { Book, BookMetadata } from "../types.js";

/**
 * Capitalization-based proper-noun classification for a surface form:
 *  - `confirmed` — capitalized in ≥2 mid-sentence occurrences (≥90%): a name.
 *  - `likely`    — capitalized in exactly one mid-sentence occurrence: probably a name.
 * Mid-sentence = not sentence-initial and not ALL-CAPS (those carry no signal).
 */
export type ProperNounClass = "confirmed" | "likely";

export interface WordFrequency {
  /** Normalized surface form (counts are still per surface form). */
  word: string;
  count: number;
  /** Base form, when {@link CountOptions.lemmatize} is set (e.g. "men" → "man"). */
  lemma?: string;
  /** Proper-noun class, when {@link CountOptions.detectProperNouns} is set. */
  properNoun?: ProperNounClass;
  /** First-occurrence sentence, when {@link CountOptions.captureExamples} is set. */
  example?: string;
}

export interface CountOptions {
  /** Drop words shorter than this many characters (after normalization). Default 1. */
  minLength?: number;
  /** Filter out basic function words. Default false. */
  excludeStopwords?: boolean;
  /** Stopword set to apply when {@link excludeStopwords} is set. Defaults to English. */
  stopwords?: ReadonlySet<string>;
  /** Attach a base-form `lemma` to each entry. Default false. */
  lemmatize?: boolean;
  /**
   * Language of the text being counted (`en`, `es`, …). Selects the lemmatizer
   * when {@link lemmatize} is set. `analyzeBook` defaults this to the book's
   * language. Omitted means English, which is what existing callers do.
   */
  language?: string;
  /** Classify each surface form as a proper noun via mid-sentence capitalization. Default false. */
  detectProperNouns?: boolean;
  /** Attach the first-occurrence sentence as a context example to each entry. Default false. */
  captureExamples?: boolean;
}

/** Mid-sentence casing tallies for one surface form (sentence-initial/ALL-CAPS excluded). */
interface CaseStats {
  title: number;
  lower: number;
}

export interface SectionRange {
  /**
   * Inclusive section-index range in reading order, 0-based — EPUB content
   * documents or PDF pages. Omit either bound to run to the start/end.
   */
  from?: number;
  to?: number;
}

export interface BookAnalysis {
  metadata: BookMetadata;
  /** Total number of sections (EPUB content documents or PDF pages) in the book. */
  sectionCount: number;
  /** The inclusive section range that was actually analyzed. */
  analyzedRange: { from: number; to: number };
  /** Total word tokens in range, before stopword/length filtering. */
  totalTokens: number;
  /** Distinct words after filtering. */
  uniqueWords: number;
  /** Word frequencies, descending by count then alphabetical. */
  frequencies: WordFrequency[];
}

/** Count word frequencies in a block of text, sorted most-frequent first. */
export function countWords(text: string, options: CountOptions = {}): WordFrequency[] {
  const cleaned = cleanText(text);
  const { counts, properStats } = tally(cleaned, options);
  const examples = options.captureExamples ? captureExamples(cleaned) : undefined;
  return tallyToFrequencies(counts, options.lemmatize, properStats, examples, options.language);
}

/**
 * Analyze a book (EPUB or PDF) into a frequency report, optionally restricted to
 * a section range. This is the primary entry point for the "book -> word list"
 * feature.
 */
export function analyzeBook(
  book: Book,
  options: CountOptions & SectionRange = {},
): BookAnalysis {
  const last = Math.max(0, book.sections.length - 1);
  const from = clamp(options.from ?? 0, 0, last);
  const to = clamp(options.to ?? last, from, last);

  const text = cleanText(
    book.sections
      .slice(from, to + 1)
      .map((section) => section.text)
      .join("\n\n"),
  );

  const { counts, totalTokens, properStats } = tally(text, options);
  const examples = options.captureExamples ? captureExamples(text) : undefined;
  const language = options.language ?? book.metadata.language;
  const frequencies = tallyToFrequencies(
    counts,
    options.lemmatize,
    properStats,
    examples,
    language,
  );

  return {
    metadata: book.metadata,
    sectionCount: book.sections.length,
    analyzedRange: { from, to },
    totalTokens,
    uniqueWords: frequencies.length,
    frequencies,
  };
}

// --- internals ---------------------------------------------------------------

function tally(
  text: string,
  options: CountOptions,
): { counts: Map<string, number>; totalTokens: number; properStats?: Map<string, CaseStats> } {
  const minLength = options.minLength ?? 1;
  const stopwords = options.excludeStopwords
    ? options.stopwords ?? ENGLISH_STOPWORDS
    : null;

  const counts = new Map<string, number>();
  const properStats = options.detectProperNouns ? new Map<string, CaseStats>() : undefined;
  let totalTokens = 0;

  for (const tok of tokenizeWithContext(text)) {
    totalTokens++;
    // Accumulate casing evidence over ALL tokens (names aren't stopwords, but the
    // signal is independent of the frequency filters).
    if (properStats && !tok.sentenceInitial) {
      const letters = tok.raw.replace(/[^\p{L}]/gu, "");
      const allCaps = letters.length > 1 && letters === letters.toUpperCase();
      if (!allCaps) {
        const s = properStats.get(tok.word) ?? { title: 0, lower: 0 };
        if (isUpperFirst(tok.raw)) s.title++;
        else s.lower++;
        properStats.set(tok.word, s);
      }
    }
    if (tok.word.length < minLength) continue;
    if (stopwords?.has(tok.word)) continue;
    counts.set(tok.word, (counts.get(tok.word) ?? 0) + 1);
  }

  return { counts, totalTokens, properStats };
}

function tallyToFrequencies(
  counts: Map<string, number>,
  withLemma = false,
  properStats?: Map<string, CaseStats>,
  examples?: Map<string, string>,
  language?: string,
): WordFrequency[] {
  return [...counts]
    .map(([word, count]) => {
      const entry: WordFrequency = { word, count };
      if (withLemma) entry.lemma = lemmatize(word, language);
      const cls = properStats && classifyProper(properStats.get(word));
      if (cls) entry.properNoun = cls;
      const ex = examples?.get(word);
      if (ex) entry.example = ex;
      return entry;
    })
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

/**
 * A context sentence with fewer than this many words is padded with its neighbours.
 * Set generously: understanding how a word is used matters more than a tight snippet,
 * so a short line ("Silence.", a clipped verse line) pulls in the sentences around it.
 */
const MIN_CONTEXT_WORDS = 6;

/**
 * One context sentence per surface form — its first occurrence. Every counted word
 * comes from the text, so each gets a snippet (a context match is always available).
 * If the first-occurrence sentence is short (<{@link MIN_CONTEXT_WORDS} words), it's
 * padded with the neighbouring sentences so the snippet carries real context (spec 03).
 */
function captureExamples(text: string): Map<string, string> {
  const examples = new Map<string, string>();
  const sentences = splitSentences(text);
  for (let i = 0; i < sentences.length; i++) {
    const words = tokenize(sentences[i]!);
    if (words.length === 0) continue;
    let snippet: string | undefined;
    for (const word of words) {
      if (examples.has(word)) continue;
      if (snippet === undefined) {
        snippet =
          words.length < MIN_CONTEXT_WORDS
            ? [sentences[i - 1], sentences[i]!, sentences[i + 1]]
                .filter((s): s is string => Boolean(s))
                .join(" ")
            : sentences[i]!;
      }
      examples.set(word, snippet);
    }
  }
  return examples;
}

/** True when the surface form's first (letter) character is uppercase. */
function isUpperFirst(raw: string): boolean {
  const c = raw.charAt(0);
  return c !== c.toLowerCase() && c === c.toUpperCase();
}

/** Classify a surface form from its mid-sentence casing tallies. */
function classifyProper(stats?: CaseStats): ProperNounClass | undefined {
  if (!stats) return undefined;
  const n = stats.title + stats.lower;
  if (n >= 2 && stats.title / n >= 0.9) return "confirmed";
  if (n === 1 && stats.title === 1) return "likely";
  return undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

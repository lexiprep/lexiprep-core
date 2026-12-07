import { describe, expect, it } from "vitest";
import { decodeFrontCoded } from "../src/lemmatize/frontcode.js";

/** One SMFC1 record: shared prefix, key suffix, then a value. */
function record(shared: number, suffix: string, value: "same" | "literal" | { trim: number; rest: string }): Buffer {
  const key = Buffer.from(suffix, "utf8");
  const parts: Buffer[] = [Buffer.from([shared, key.length]), key];
  if (value === "same") {
    parts.push(Buffer.from([254]));
  } else if (value === "literal") {
    throw new Error("literal needs bytes");
  } else {
    const rest = Buffer.from(value.rest, "utf8");
    parts.push(Buffer.from([value.trim, rest.length]), rest);
  }
  return Buffer.concat(parts);
}

function literal(shared: number, suffix: string, text: string): Buffer {
  const key = Buffer.from(suffix, "utf8");
  const value = Buffer.from(text, "utf8");
  return Buffer.concat([
    Buffer.from([shared, key.length]),
    key,
    Buffer.from([255, value.length]),
    value,
  ]);
}

function stream(records: Buffer[]): Buffer {
  return Buffer.concat([Buffer.from("SMFC1\x00", "utf8"), Buffer.from([records.length]), ...records]);
}

describe("decodeFrontCoded", () => {
  it("rebuilds keys from shared prefixes and suffix-edits values", () => {
    const data = stream([
      record(0, "ab", { trim: 1, rest: "" }),
      record(1, "c", "same"),
      literal(1, "d", "dee"),
    ]);
    expect(decodeFrontCoded(data)).toEqual(
      new Map([
        ["ab", "a"],
        ["ac", "a"],
        ["ad", "dee"],
      ]),
    );
  });

  it("rejects a stream that is not SMFC1", () => {
    expect(() => decodeFrontCoded(Buffer.from("nope"))).toThrow(/front-coded/);
  });
});

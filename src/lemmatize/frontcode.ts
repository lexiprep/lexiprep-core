/**
 * Decoder for simplemma's front-coded dictionary stream (magic `SMFC1`).
 *
 * Keys are sorted. Each key stores only the bytes past the prefix it shares
 * with the previous key. Each value is a suffix edit of its own key, a copy
 * of the previous value, or a literal. This is the on-disk form of
 * simplemma 2.0.0 after the xz wrapper is removed — see `frontcode.py` in
 * that revision. The byte layout is copied so a snapshot of `es.plzma`
 * or `ro.plzma` decodes to the same pairs.
 */

const MAGIC = "SMFC1";
const SAME_AS_PREV = 254;
const LITERAL_VALUE = 255;
const CORRUPT = "truncated or corrupt front-coded stream";

function readVarint(data: Buffer, pos: number): [number, number] {
  let result = 0;
  let shift = 0;
  while (true) {
    const byte = data[pos];
    if (byte === undefined) throw new Error(CORRUPT);
    pos += 1;
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [result, pos];
    shift += 7;
  }
}

/** Prefix of `prev` (first `head` bytes) plus `data[start, start+len)`. */
function join(prev: Buffer, head: number, data: Buffer, start: number, len: number): Buffer {
  const out = Buffer.allocUnsafe(head + len);
  if (head > 0) prev.copy(out, 0, 0, head);
  if (len > 0) data.copy(out, head, start, start + len);
  return out;
}

function reverseBytes(buf: Buffer): Buffer {
  const out = Buffer.allocUnsafe(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[buf.length - 1 - i]!;
  return out;
}

/** Decode an already-decompressed SMFC1 stream into form → lemma. */
export function decodeFrontCoded(data: Buffer): Map<string, string> {
  if (data.length < MAGIC.length + 1 || data.subarray(0, MAGIC.length).toString("utf8") !== MAGIC) {
    throw new Error("not a front-coded stream");
  }
  let pos = MAGIC.length;
  const reverse = (data[pos]! & 0x01) !== 0;
  pos += 1;
  let count: number;
  [count, pos] = readVarint(data, pos);

  const result = new Map<string, string>();
  let prevKey: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  let prevValue: Buffer<ArrayBufferLike> = Buffer.alloc(0);

  try {
    for (let n = 0; n < count; n++) {
      let shared: number;
      let suffixLen: number;
      [shared, pos] = readVarint(data, pos);
      [suffixLen, pos] = readVarint(data, pos);
      if (pos + suffixLen > data.length) throw new Error(CORRUPT);
      // A shared length past the previous key takes the whole key, no padding.
      const storedKey = join(prevKey, Math.min(shared, prevKey.length), data, pos, suffixLen);
      pos += suffixLen;

      const trim = data[pos];
      if (trim === undefined) throw new Error(CORRUPT);
      pos += 1;

      let storedValue: Buffer<ArrayBufferLike>;
      if (trim === SAME_AS_PREV) {
        storedValue = prevValue;
      } else {
        let valueLen: number;
        [valueLen, pos] = readVarint(data, pos);
        if (pos + valueLen > data.length) throw new Error(CORRUPT);
        const head = trim === LITERAL_VALUE ? -1 : Math.max(0, storedKey.length - trim);
        storedValue =
          head < 0
            ? Buffer.from(data.subarray(pos, pos + valueLen))
            : join(storedKey, head, data, pos, valueLen);
        pos += valueLen;
      }

      const key = reverse ? reverseBytes(storedKey) : storedKey;
      const value = reverse ? reverseBytes(storedValue) : storedValue;
      result.set(key.toString("utf8"), value.toString("utf8"));
      prevKey = storedKey;
      prevValue = storedValue;
    }
  } catch (err) {
    if (err instanceof Error && err.message === CORRUPT) throw err;
    throw new Error(CORRUPT);
  }

  if (result.size !== count) throw new Error(CORRUPT);
  return result;
}

// A bench post is one JPG with a small note inside it, in the comment part that every
// JPG can carry. /bench/post/ writes the note and scripts/bench.mjs reads it.
const TAG = 'bench:';

/** Puts the note right after the start marker. */
export function writeNote(jpg, note) {
  const text = new TextEncoder().encode(TAG + JSON.stringify(note));
  const size = text.length + 2;
  const out = new Uint8Array(jpg.length + size + 2);
  out.set(jpg.subarray(0, 2));
  out.set([0xff, 0xfe, size >> 8, size & 255], 2);
  out.set(text, 6);
  out.set(jpg.subarray(2), 6 + text.length);
  return out;
}

/** Returns the note, or null when the file has none. */
export function readNote(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 4 < b.length && b[i] === 0xff && b[i + 1] !== 0xda; ) {
    const size = (b[i + 2] << 8) | b[i + 3];
    if (b[i + 1] === 0xfe) {
      const text = new TextDecoder().decode(b.subarray(i + 4, i + 2 + size));
      if (text.startsWith(TAG)) return JSON.parse(text.slice(TAG.length));
    }
    i += 2 + size;
  }
  return null;
}

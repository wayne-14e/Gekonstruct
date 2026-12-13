/**
 * PDF standard fonts only cover WinAnsi, so model prose (smart quotes, arrows,
 * em dashes) must be reduced to safe ASCII before drawing. These helpers are pure
 * and unit-tested; `pdf-generator.ts` owns the actual PDF document.
 */

const REPLACEMENTS: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201a": "'",
  "\u201b": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u201e": '"',
  "\u201f": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2212": "-",
  "\u2026": "...",
  "\u2192": "->",
  "\u2190": "<-",
  "\u2194": "<->",
  "\u2022": "-",
  "\u00a0": " ",
  "\u00b7": "-",
  "\u00d7": "x",
  "\u2265": ">=",
  "\u2264": "<=",
  "\u00ae": "(R)",
  "\u00a9": "(C)",
  "\u2122": "(TM)",
};

/** Convert arbitrary model text to characters the standard PDF fonts can encode. */
export function sanitizePdfText(input: string): string {
  const normalized = input.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  let output = "";

  for (const char of normalized) {
    if (char === "\n" || char === "\t") {
      output += char === "\t" ? " " : "\n";
      continue;
    }
    const replacement = REPLACEMENTS[char];
    if (replacement !== undefined) {
      output += replacement;
      continue;
    }
    const code = char.codePointAt(0) ?? 0;
    output += code >= 32 && code <= 126 ? char : " ";
  }

  return output;
}

/**
 * Wrap sanitized text to a pixel width. Explicit newlines start a new line; words
 * longer than the width are hard-split so they can never overflow the page.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (value: string) => number,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");

  for (const paragraph of paragraphs) {
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }

    const words = paragraph.trim().split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = "";
      }

      let remaining = word;
      while (remaining && measure(remaining) > maxWidth) {
        let cut = remaining.length;
        while (cut > 1 && measure(remaining.slice(0, cut)) > maxWidth) cut -= 1;
        lines.push(remaining.slice(0, cut));
        remaining = remaining.slice(cut);
      }
      current = remaining;
    }

    if (current) lines.push(current);
  }

  return lines;
}

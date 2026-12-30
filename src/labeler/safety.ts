import type { Entry, Segment, Settings } from '../interfaces';

const escapeCharacter = '\\';
const delimiterModes: readonly Settings['onDelimiter'][] = ['allow', 'throw', 'escape'];
const emptyModes: readonly Settings['onEmpty'][] = ['allow', 'throw'];

/**
 * @description Converts a segment to its text. A missing value is refused, because its text would
 * give every caller with a missing value the same label.
 *
 * @throws {TypeError} When the segment is `null`, `undefined` or `NaN`
 */
export function toSegmentText(segment: Segment, position: number): string {
  if (segment === null || segment === undefined || Number.isNaN(segment)) {
    throw new TypeError(`The segment at position ${position} is ${String(segment)}`);
  }

  return String(segment);
}

/**
 * @description Every delimiter that can appear in the label, without duplicates. The last segment's
 * delimiter, the prefix and the suffix count even when they aren't rendered, because another label
 * can contain them.
 */
export function delimitersInUse(entries: readonly Entry[], settings: Settings): string[] {
  const outer = [settings.prependDelimiter, settings.appendDelimiter].filter((text) => text !== '');

  return [...new Set([...entries.map(({ label }) => label.delimiter), ...outer])];
}

/**
 * @description Puts a `\` before every `\` in the text, and before every character where a delimiter
 * would start.
 */
export function escapeSegment(text: string, delimiters: readonly string[]): string {
  const padded = padWithDelimiters(text, delimiters);
  let escaped = '';

  for (let i = 0; i < text.length; i++) {
    const special = text[i] === escapeCharacter || padded.some(([d, end]) => end.startsWith(d, i));
    escaped += special ? `${escapeCharacter}${text[i]}` : text[i];
  }

  return escaped;
}

/**
 * @description Checks a whole label against its settings. Errors give the position of a segment and
 * never its text, which may be sensitive.
 *
 * @throws {TypeError} When a mode is unknown
 * @throws {RangeError} When the settings refuse a segment
 */
export function assertValid(entries: readonly Entry[], settings: Settings): void {
  assertMode('onEmpty', settings.onEmpty, emptyModes);
  assertMode('onDelimiter', settings.onDelimiter, delimiterModes);

  if (settings.onEmpty === 'throw') {
    const empty = entries.find(({ label }) => label.label === '');

    if (empty) {
      throw new RangeError(`The segment at position ${empty.position} is empty`);
    }
  }

  if (settings.onDelimiter !== 'allow') {
    const delimiters = delimitersInUse(entries, settings);

    assertSafeDelimiters(delimiters, settings.onDelimiter);

    if (settings.onDelimiter === 'throw') {
      assertNoDelimiters(entries, delimiters);
    }
  }
}

function assertSafeDelimiters(delimiters: readonly string[], mode: Settings['onDelimiter']): void {
  if (delimiters.includes('')) {
    throw new RangeError(`A delimiter can't be empty when onDelimiter is '${mode}'`);
  }

  if (mode === 'escape' && delimiters.some((delimiter) => delimiter.includes(escapeCharacter))) {
    throw new RangeError(`A delimiter can't contain '${escapeCharacter}' when onDelimiter is 'escape'`);
  }
}

function assertNoDelimiters(entries: readonly Entry[], delimiters: readonly string[]): void {
  for (const { position, label } of entries) {
    const text = label.label;

    // The padding itself always matches at `text.length`, so only an earlier match is a conflict.
    if (padWithDelimiters(text, delimiters).some(([d, end]) => end.indexOf(d) < text.length)) {
      throw new RangeError(`The segment at position ${position} contains a delimiter, or part of one`);
    }
  }
}

/**
 * @description Pairs each delimiter with the text followed by that delimiter. Searching there also
 * finds a delimiter that starts at the end of the text, such as `::` after `a:`.
 *
 * Built once per segment, because doing it for every character is quadratic in the segment's length.
 */
function padWithDelimiters(
  text: string,
  delimiters: readonly string[],
): (readonly [delimiter: string, padded: string])[] {
  return delimiters.map((d) => [d, text + d] as const);
}

function assertMode<Mode extends string>(name: string, mode: Mode, modes: readonly Mode[]): void {
  if (!modes.includes(mode)) {
    throw new TypeError(`${name} must be one of: ${modes.join(', ')}`);
  }
}

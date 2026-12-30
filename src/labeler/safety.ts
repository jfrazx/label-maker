import type { Entry, Segment, Settings } from '../interfaces';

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
 * @description Checks a whole label against its settings. Errors give the position of a segment and
 * never its text, which may be sensitive.
 *
 * @throws {TypeError} When a mode is unknown
 * @throws {RangeError} When the settings refuse a segment
 */
export function assertValid(entries: readonly Entry[], settings: Settings): void {
  assertMode('onEmpty', settings.onEmpty, emptyModes);

  if (settings.onEmpty === 'throw') {
    const empty = entries.find(({ label }) => label.label === '');

    if (empty) {
      throw new RangeError(`The segment at position ${empty.position} is empty`);
    }
  }
}

function assertMode<Mode extends string>(name: string, mode: Mode, modes: readonly Mode[]): void {
  if (!modes.includes(mode)) {
    throw new TypeError(`${name} must be one of: ${modes.join(', ')}`);
  }
}

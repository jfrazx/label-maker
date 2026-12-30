import type {
  Entry,
  Label,
  LabelerOptions,
  LabelMaker,
  LabelMethods,
  LabelOptions,
  Segment,
  Settings,
} from '../interfaces';
import { assertValid, delimitersInUse, escapeSegment, toSegmentText } from './safety';

const defaultDelimiter: string = '|';
const defaultSettings: Settings = {
  appendDelimiter: '',
  includeFinalDelimiter: false,
  includePrependedDelimiter: false,
  onDelimiter: 'allow',
  onEmpty: 'allow',
  prependDelimiter: '',
};

export class Labeler implements LabelMethods {
  /**
   * @param entries The labels, sorted by position. Gaps are not stored.
   * @param settings The settings of the whole label
   * @throws {TypeError} When a setting has an unknown mode
   * @throws {RangeError} When the last label is past the largest safe position, or the settings
   * refuse a segment
   */
  constructor(
    private readonly entries: readonly Entry[],
    private readonly settings: Settings,
  ) {
    assertPosition(entries.at(-1)?.position ?? 0);
    assertValid(entries, settings);
  }

  /**
   * @description Creates a new label maker with the specified entries
   *
   * @static
   * @param {Entry[]} entries
   * @param {Settings} settings
   * @returns {LabelMaker}
   * @memberof Labeler
   */
  static create(entries: readonly Entry[], settings: Settings = defaultSettings): LabelMaker {
    const labelMaker = new Labeler(entries, settings);
    const labeler = <LabelMaker>labelMaker.labeler.bind(labelMaker);

    labeler.toString = labelMaker.toString.bind(labelMaker);
    labeler.replace = labelMaker.replace.bind(labelMaker);
    labeler.toJSON = labelMaker.toJSON.bind(labelMaker);
    labeler.before = labelMaker.before.bind(labelMaker);
    labeler.labels = labelMaker.labels.bind(labelMaker);
    labeler.remove = labelMaker.remove.bind(labelMaker);
    labeler.after = labelMaker.after.bind(labelMaker);
    labeler.clear = labelMaker.clear.bind(labelMaker);
    labeler.get = labelMaker.get.bind(labelMaker);
    labeler.at = labelMaker.at.bind(labelMaker);

    return labeler;
  }

  /**
   * @description Converts the labels into a string representation. Gaps are skipped.
   *
   * @returns {string} The string representation of the labels
   */
  toString(): string {
    const last = this.entries.at(-1);

    if (!last) {
      return '';
    }

    const { appendDelimiter, includeFinalDelimiter, includePrependedDelimiter, prependDelimiter } =
      this.settings;
    const render = this.segmentRenderer();
    const prefix = includePrependedDelimiter ? prependDelimiter || last.label.delimiter : '';
    const suffix = includeFinalDelimiter ? appendDelimiter || last.label.delimiter : '';

    return this.entries.reduce(
      (memo: string, entry: Entry) =>
        `${memo}${render(entry.label.label)}${entry === last ? suffix : entry.label.delimiter}`,
      prefix,
    );
  }

  /**
   * @description Converts the labels into a string for `JSON.stringify`
   *
   * @returns {string} The same string as `toString()`
   */
  toJSON(): string {
    return this.toString();
  }

  /**
   * @description Creates a new label at the end of the list
   *
   * @param label
   * @param options
   * @returns {LabelMaker} A new label maker with the new label
   */
  labeler(label: Segment, options: LabelOptions = {}): LabelMaker {
    return this.at(this.length, label, options);
  }

  /**
   * @description Creates a new label after the specified position. Without labels, a negative
   * position has nothing to count from, so the new label goes to position 0.
   *
   * @param position
   * @param label
   * @param options
   * @returns {LabelMaker} A new label maker with the new label
   */
  after(position: number, label: Segment, options: LabelOptions = {}): LabelMaker {
    const previous = this.resolve(position);
    const isFirst = position < 0 && this.length === 0;

    return this.at(isFirst ? 0 : previous + 1, label, options);
  }

  /**
   * @description Creates a new label at the specified position. If the position is taken, the label
   * there and everything after it, gaps included, move up by one. A gap is filled without moving
   * anything.
   *
   * @param position
   * @param label
   * @param options
   * @returns {LabelMaker} A new label maker with the new label
   */
  at(position: number, label: Segment, options: LabelOptions = {}): LabelMaker {
    const actualPosition = this.resolve(position);
    const opts = toOptions(options);

    const before = this.entries.filter((entry) => entry.position < actualPosition);
    const after = this.entries.slice(before.length);
    const isTaken = after[0]?.position === actualPosition;

    const neighbour = before.at(-1) ?? after[0];
    const delimiter = String(opts.delimiter ?? neighbour?.label.delimiter ?? defaultDelimiter);

    return Labeler.create(
      [
        ...before,
        { position: actualPosition, label: { label: toSegmentText(label, actualPosition), delimiter } },
        ...(isTaken ? shift(after, 1) : after),
      ],
      this.mergeSettings(opts),
    );
  }

  /**
   * @description Creates a new label directly in front of the specified position
   *
   * @param position
   * @param label
   * @param options
   * @returns {LabelMaker} A new label maker with the new label
   */
  before(position: number, label: Segment, options: LabelOptions = {}): LabelMaker {
    return this.at(position, label, options);
  }

  /**
   * @description Clears all labels and settings from the label maker
   *
   * @returns {LabelMaker} A new label maker with no labels and the default settings
   */
  clear(): LabelMaker {
    return Labeler.create([]);
  }

  /**
   * @description Retrieves a copy of the label at the specified position
   *
   * @param position
   * @returns {Label | undefined} The label, or `undefined` for a gap or a position past the end
   */
  get(position: number): Label | undefined {
    const entry = this.find(this.resolve(position));
    return entry && { ...entry.label };
  }

  /**
   * @description Retrieves copies of all labels in the label maker, without gaps
   *
   * @returns {Label[]} All labels in the label maker
   */
  labels(): Label[] {
    return this.entries.map(({ label }) => ({ ...label }));
  }

  /**
   * @description Removes the specified position. Everything after it moves down by one, even when
   * the position is a gap.
   *
   * @param position
   * @returns {LabelMaker} A new label maker with the position removed
   */
  remove(position: number): LabelMaker {
    const actualPosition = this.resolve(position);
    const before = this.entries.filter((entry) => entry.position < actualPosition);
    const after = this.entries.filter((entry) => entry.position > actualPosition);

    return Labeler.create([...before, ...shift(after, -1)], this.settings);
  }

  /**
   * @description Replaces the label at the specified position. The delimiter is kept unless a new
   * one is passed. On a gap or past the end, this is the same as `at`.
   *
   * @param position
   * @param label
   * @param options
   * @returns {LabelMaker} A new label maker with the label replaced
   */
  replace(position: number, label: Segment, options: LabelOptions = {}): LabelMaker {
    const actualPosition = this.resolve(position);
    const replaced = this.find(actualPosition);

    if (!replaced) {
      return this.at(actualPosition, label, options);
    }

    const opts = toOptions(options);
    const delimiter = String(opts.delimiter ?? replaced.label.delimiter);
    const replacement: Entry = {
      position: actualPosition,
      label: { label: toSegmentText(label, actualPosition), delimiter },
    };

    return Labeler.create(
      this.entries.map((entry) => (entry === replaced ? replacement : entry)),
      this.mergeSettings(opts),
    );
  }

  /**
   * @description The number of positions in use, gaps included
   */
  private get length(): number {
    const last = this.entries.at(-1);
    return last ? last.position + 1 : 0;
  }

  /**
   * @description How a segment's text appears in the string. It is stored as it was passed, and
   * only escaped here.
   */
  private segmentRenderer(): (text: string) => string {
    if (this.settings.onDelimiter !== 'escape') {
      return (text) => text;
    }

    const delimiters = delimitersInUse(this.entries, this.settings);
    return (text) => escapeSegment(text, delimiters);
  }

  /**
   * @description Turns a position passed by the caller into an actual position.
   *
   * Negative positions count from the end, and stop at 0. Positions past the end are kept, so that
   * labels can be generated from computed positions.
   *
   * @throws {RangeError} When the position is not a safe integer
   */
  private resolve(position: number): number {
    assertPosition(position);
    return position < 0 ? Math.max(position + this.length, 0) : position;
  }

  private find(position: number): Entry | undefined {
    return this.entries.find((entry) => entry.position === position);
  }

  /**
   * @description Applies the options that were passed over the current settings. A mode is inherited
   * only when it is `undefined`, so that `null` is refused as an unknown mode.
   */
  private mergeSettings(options: LabelerOptions): Settings {
    const { settings } = this;

    return {
      appendDelimiter: toOuterText(options.appendDelimiter ?? settings.appendDelimiter),
      includeFinalDelimiter:
        options.includeFinalDelimiter ??
        (options.appendDelimiter ? true : settings.includeFinalDelimiter),
      includePrependedDelimiter:
        options.includePrependedDelimiter ??
        (options.prependDelimiter ? true : settings.includePrependedDelimiter),
      onDelimiter: options.onDelimiter === undefined ? settings.onDelimiter : options.onDelimiter,
      onEmpty: options.onEmpty === undefined ? settings.onEmpty : options.onEmpty,
      prependDelimiter: toOuterText(options.prependDelimiter ?? settings.prependDelimiter),
    };
  }
}

function assertPosition(position: number): void {
  if (!Number.isSafeInteger(position)) {
    throw new RangeError(`A label position must be a safe integer, but got ${String(position)}`);
  }
}

function toOptions(options: LabelOptions): LabelerOptions {
  return typeof options === 'string' ? { delimiter: options } : options;
}

/**
 * Untyped callers can pass anything as a delimiter. Converting it when it is stored means that a
 * value without a text form is refused then, and not by `toString()`. `false` means no prefix or
 * suffix, as in `isLast && '!'`.
 */
function toOuterText(delimiter: string): string {
  return String(delimiter || '');
}

function shift(entries: readonly Entry[], by: number): Entry[] {
  return entries.map(({ position, label }) => ({ position: position + by, label }));
}

export type LabelOptions = string | LabelerOptions;

/**
 * `delimiter` applies to the segment it is passed with. Every other option applies to the whole
 * label: the most recent value wins, and `clear()` resets it.
 */
export interface LabelerOptions {
  /**
   * @description Delimiter to utilize between label segments.
   * @default '|'
   */
  delimiter?: string;

  /**
   * @description Delimiter to append after the last label.
   * @default ''
   */
  appendDelimiter?: string;

  /**
   * @description Boolean value indicating whether to include the delimiter after the last label.
   * @default false
   */
  includeFinalDelimiter?: boolean;

  /**
   * @description Boolean indicating whether empty segments should be included.
   * @todo Implement this option.
   * @default false
   */
  // includeEmptySegments?: boolean;

  /**
   * @description Boolean value indicating whether to include the delimiter before the first label.
   * @default false
   */
  includePrependedDelimiter?: boolean;

  /**
   * @description String to prepend before the first label.
   * @default ''
   */
  prependDelimiter?: string;
}

export interface Label {
  /**
   * @description Label text.
   */
  label: string;

  /**
   * @description Delimiter between this label and the next one.
   */
  delimiter: string;
}

/**
 * Positions start at 0. Negative positions count from the end, and stop at 0. A position that isn't
 * a safe integer throws a `RangeError`.
 */
export interface LabelMethods {
  /**
   * Inserts a label after the specified position.
   */
  after(position: number, label: string, options?: LabelOptions): LabelMaker;

  /**
   * Inserts a label at the specified position. Later labels move up only if the position is taken.
   */
  at(position: number, label: string, options?: LabelOptions): LabelMaker;

  /**
   * Inserts a label directly in front of the specified position.
   */
  before(position: number, label: string, options?: LabelOptions): LabelMaker;

  /**
   * Clears all labels and settings.
   */
  clear(): LabelMaker;

  /**
   * Gets a copy of the label at the specified position, or `undefined` if there is none.
   */
  get(position: number): Label | undefined;

  /**
   * Gets copies of all labels.
   */
  labels(): Label[];

  /**
   * Removes the label at the specified position. Later labels move down.
   */
  remove(position: number): LabelMaker;

  /**
   * Replaces the label at the specified position. Keeps its delimiter unless a new one is passed.
   */
  replace(position: number, label: string, options?: LabelOptions): LabelMaker;

  /**
   * Returns the same string as `toString()`, so that `JSON.stringify` keeps the label.
   */
  toJSON(): string;
}

// A label maker is itself a function. Dropping `Function` would change the public type.
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
export interface LabelMaker extends Function, LabelMethods {
  (label: string, options?: LabelOptions): LabelMaker;
}

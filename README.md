# Label Maker

Continuous label generator

## Install

```bash
npm install @status/label-maker
```

or

```bash
yarn add @status/label-maker
```

## Usage

Generate endless labels with `@status/label-maker`:

```typescript
import { LabelMaker, labelMaker } from '@status/label-maker';

const labeler: LabelMaker = labelMaker('foo')('bar');

expect(labeler('baz').toString()).to.equal('foo|bar|baz');
```

Default delimiter is `|` but is easily changed:

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  includeFinalDelimiter: true,
  delimiter: '\t',
});

expect(`${labeler('qux', '|')}`).to.equal('foo:bar>baz\tqux|');
```

Passing a label: (string or number) as first parameter is required. `null`, `undefined` and `NaN` throw a `TypeError`, so that a missing value can't become part of a label. You may optionally provide an alternate delimiter: (string) as a second parameter, or an object with the properties described [below](#options).

## Methods

### `after`

Add a segment to the label after the specified position. Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').after(0, 'baz');

expect(labeler('qux').toString()).to.equal('foo|baz|bar|qux');
```

### `at`

Add a segment to the label at the specified position. Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').at(1, 'baz');

expect(labeler('qux').toString()).to.equal('foo|baz|bar|qux');
```

### `before`

Add a segment to the label directly in front of the specified position. Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').before(1, 'baz');

expect(labeler('qux').toString()).to.equal('foo|baz|bar|qux');
```

### `clear`

Clear the label and its [options](#options). Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').clear();

expect(labeler('qux').toString()).to.equal('qux');
```

### `get`

Get a copy of the `Label` object at the specified position, or `undefined` if there is none.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar');

expect(labeler('baz').get(1)).to.deep.equal({
  label: 'bar',
  delimiter: '|',
});
```

### `labels`

Retrieves copies of all the label objects.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar');
const labels: Label[] = labeler('baz').labels();

expect(labels).to.have.lengthOf(3);
```

### `remove`

Remove a segment from the label at the specified position. Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').remove(1);

expect(labeler('qux').toString()).to.equal('foo|qux');
```

### `replace`

Replace a segment in the label at the specified position. The segment keeps its delimiter unless you pass a new one. Returns a new label maker.

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar').replace(1, 'baz');

expect(labeler('qux').toString()).to.equal('foo|baz|qux');
```

### `toJSON`

Returns the same string as `toString()`. `JSON.stringify` calls it for you.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar');

expect(JSON.stringify({ key: labeler })).to.equal('{"key":"foo:bar"}');
```

## Positions

Positions start at 0. Negative positions count from the end, so -1 is the last segment. A negative position that goes past the start means 0:

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar');

expect(labeler.at(-1, 'baz').toString()).to.equal('foo|baz|bar');
expect(labeler.remove(-9).toString()).to.equal('bar');
```

`after(-1, …)` always adds a segment at the end. On an empty label maker, that is position 0.

A position past the end is kept, which leaves a gap. Gaps don't appear in the string or in `labels()`, and `get` returns `undefined` for them. This lets you fill positions in any order:

```typescript
const labeler: LabelMaker = labelMaker.at(2, 'baz').at(0, 'foo');

expect(labeler.toString()).to.equal('foo|baz');
expect(labeler.get(1)).to.equal(undefined);
expect(labeler.at(1, 'bar').toString()).to.equal('foo|bar|baz');
```

Adding a segment at a position that is taken moves that segment and everything after it up by one, gaps included. Removing a position moves everything after it down by one, even if the position is a gap.

A position that isn't a safe integer, such as `NaN`, `0.5` or `Infinity`, throws a `RangeError`. So does adding a segment that would push another one past `Number.MAX_SAFE_INTEGER`.

## Using labels as keys

A label maker is a function. `Map` and `Set` keys and `===` compare label makers by identity, so two equal labels don't match there. Pass a string instead, with `` `${label}` `` or `label.toString()`:

```typescript
const label: LabelMaker = labelMaker('user', ':')('42');
const cache = new Map([[`${label}`, 'cached']]);

expect(cache.get(labelMaker('user', ':')('42').toString())).to.equal('cached');
```

By default, a segment can contain a delimiter, so two different lists of segments can produce the same key:

```typescript
expect(labelMaker('user', ':')('a:b').toString()).to.equal('user:a:b');
expect(labelMaker('user', ':')('a')('b').toString()).to.equal('user:a:b');
```

Set [`onDelimiter`](#ondelimiter) to `'escape'` or `'throw'` to prevent that, above all when a segment comes from user input or another system:

```typescript
const key: LabelMaker = labelMaker('user', { delimiter: ':', onDelimiter: 'escape' });

expect(key('a:b').toString()).to.equal('user:a\\:b');
expect(key('a')('b').toString()).to.equal('user:a:b');
```

This has a limit: different segments give different labels only when the labels use the same delimiter at each position. `labelMaker('a:b', { onDelimiter: 'escape' })` uses `|`, so it still gives the same string as `labelMaker('a', ':')('b')`. Build all the keys that share a cache in the same way.

If your keys have a prefix, set its text with `prependDelimiter`. With only `includePrependedDelimiter`, the prefix is the last segment's delimiter, so it can differ between keys, and two of them can then give the same string.

## Options

`delimiter` applies to the segment you pass it with. Later segments use it too, until you pass another one. Every other option applies to the whole label, whichever segment you pass it with. The most recent value wins, and `clear()` resets it:

```typescript
const labeler: LabelMaker = labelMaker('foo')('bar', { appendDelimiter: '!' });

expect(labeler.remove(1).toString()).to.equal('foo!');
expect(labeler.clear()('qux').toString()).to.equal('qux');
```

### `appendDelimiter`

Supply a final delimiter to use at the end of the label.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  appendDelimiter: '|',
});

expect(labeler('qux').toString()).to.equal('foo:bar>baz>qux|');
```

### `delimiter`

Delimiter to use between label segments. Default is `|`. Can vary between segments.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  delimiter: '\t',
});

expect(labeler('qux').toString()).to.equal('foo:bar>baz\tqux');
```

### `includeFinalDelimiter`

Include final delimiter in the label. Default is `false`. Will use last provided value. Is set to true if `appendDelimiter` is provided.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  includeFinalDelimiter: true,
});

expect(labeler('qux').toString()).to.equal('foo:bar>baz>qux>');
```

### `onDelimiter`

What to do with a segment that contains a delimiter. Default is `'allow'`.

- `'allow'` keeps the segment as it is.
- `'throw'` refuses it. The call that would make the label unsafe throws a `RangeError`, which gives the segment's position but not its text.
- `'escape'` puts a `\` before the delimiter in the string, and before every `\` in a segment. `get` and `labels` still return the original text.

```typescript
const escaped: LabelMaker = labelMaker('foo', { delimiter: ':', onDelimiter: 'escape' });

expect(escaped('bar:baz').toString()).to.equal('foo:bar\\:baz');
expect(escaped('bar:baz').get(1)?.label).to.equal('bar:baz');

const strict: LabelMaker = labelMaker('foo', { delimiter: ':', onDelimiter: 'throw' });

expect(() => strict('bar:baz')).to.throw(RangeError);
```

Every segment is checked against every delimiter in the label, including `appendDelimiter` and `prependDelimiter`, even when they don't appear in the string. A segment that ends with the start of a longer delimiter counts too, such as `a:` with the delimiter `::`.

Some delimiters can't be made safe, and throw a `RangeError`: an empty one with `'throw'` or `'escape'`, and one that contains `\` with `'escape'`.

### `onEmpty`

What to do with empty segments. Default is `'allow'`, which keeps them. With `'throw'`, the call that would give the label an empty segment throws a `RangeError`. That includes empty segments that were already there when you pass the option.

```typescript
expect(labelMaker('foo')('')('bar').toString()).to.equal('foo||bar');

const labeler: LabelMaker = labelMaker('foo', { onEmpty: 'throw' });

expect(() => labeler('')).to.throw(RangeError);
```

### `prependDelimiter`

Delimiter to use before first segment.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  prependDelimiter: '|',
});

expect(labeler('qux').toString()).to.equal('|foo:bar>baz>qux');
```

### `includePrependedDelimiter`

Include delimiter before first segment. Default is `false`. Is set to true if `prependDelimiter` is provided.

```typescript
const labeler: LabelMaker = labelMaker('foo', ':')('bar', '>')('baz', {
  includePrependedDelimiter: true,
});

expect(labeler('qux').toString()).to.equal('>foo:bar>baz>qux');
```

import { labelMaker } from '../src';
import type { LabelerOptions, LabelMaker } from '../src';
import { expect } from 'chai';
import { describe, it } from 'vitest';

const abc = labelMaker('a', ':')('b', '>')('c');

describe(`Positions`, () => {
  describe(`every method at every kind of position on a:b>c`, () => {
    it.each([
      { position: 0, at: 'X:a:b>c', after: 'a:X:b>c', replace: 'X:b>c', remove: 'b>c', get: 'a' },
      { position: 1, at: 'a:X:b>c', after: 'a:b>X>c', replace: 'a:X>c', remove: 'a:c', get: 'b' },
      { position: 2, at: 'a:b>X>c', after: 'a:b>c>X', replace: 'a:b>X', remove: 'a:b', get: 'c' },
      { position: -1, at: 'a:b>X>c', after: 'a:b>c>X', replace: 'a:b>X', remove: 'a:b', get: 'c' },
      { position: -9, at: 'X:a:b>c', after: 'a:X:b>c', replace: 'X:b>c', remove: 'b>c', get: 'a' },
      {
        position: 5,
        at: 'a:b>c>X',
        after: 'a:b>c>X',
        replace: 'a:b>c>X',
        remove: 'a:b>c',
        get: undefined,
      },
    ])(`position $position`, ({ position, at, after, replace, remove, get }) => {
      expect(`${abc.at(position, 'X')}`).to.equal(at);
      expect(`${abc.before(position, 'X')}`).to.equal(at);
      expect(`${abc.after(position, 'X')}`).to.equal(after);
      expect(`${abc.replace(position, 'X')}`).to.equal(replace);
      expect(`${abc.remove(position)}`).to.equal(remove);
      expect(abc.get(position)?.label).to.equal(get);
      expect(`${abc}`).to.equal('a:b>c');
    });

    it(`should use a delimiter passed to replace`, () => {
      expect(`${abc.replace(1, 'X', '-')}`).to.equal('a:X-c');
    });
  });

  describe(`gaps`, () => {
    const gap = labelMaker('a')('b').at(5, 'X');

    it(`should leave gaps out of the string, get and labels`, () => {
      expect(`${gap}`).to.equal('a|b|X');
      expect(gap.get(3)).to.be.undefined;
      expect(gap.labels()).to.have.lengthOf(3);
    });

    it(`should keep working after further changes`, () => {
      expect(`${gap('c')}`).to.equal('a|b|X|c');
      expect(gap('c').get(6)?.label).to.equal('c');
      expect(`${gap.remove(0)}`).to.equal('b|X');
    });

    it(`should shift gaps along with the labels`, () => {
      expect(gap.at(0, 'Y').get(6)?.label).to.equal('X');
      expect(gap.remove(3).get(4)?.label).to.equal('X');
    });

    it(`should fill a gap without moving later labels`, () => {
      const filled = gap.at(3, 'Y');

      expect(filled.get(3)?.label).to.equal('Y');
      expect(filled.get(5)?.label).to.equal('X');
    });

    it(`should fill a gap with replace`, () => {
      const filled = gap.replace(3, 'Y');

      expect(filled.get(3)?.label).to.equal('Y');
      expect(filled.get(5)?.label).to.equal('X');
    });

    it(`should keep the position of a replaced label after a gap`, () => {
      expect(gap.replace(5, 'Y').get(5)?.label).to.equal('Y');
    });

    it(`should keep the position of the first label`, () => {
      expect(labelMaker.at(3, 'L3').get(3)?.label).to.equal('L3');
    });

    it.each([-1, -9])(`should leave no gap for after(%i) without labels`, (position) => {
      expect(labelMaker.after(position, 'X').get(0)?.label).to.equal('X');
      expect(labelMaker('a').remove(0).after(position, 'X').get(0)?.label).to.equal('X');
    });

    it(`should append with after(-1), starting without labels`, () => {
      const label = ['x', 'y', 'z'].reduce<LabelMaker>((maker, s) => maker.after(-1, s), labelMaker);

      expect(`${label}`).to.equal('x|y|z');
      expect(`${label.remove(0)}`).to.equal('y|z');
    });

    it(`should keep a position passed to after without labels`, () => {
      expect(labelMaker.after(0, 'X').get(1)?.label).to.equal('X');
    });

    it(`should inherit the delimiter of the nearest label`, () => {
      expect(gap.at(4, 'Y', ':').at(3, 'Z').get(3)?.delimiter).to.equal('|');
      expect(labelMaker.at(3, 'L3', ':').at(0, 'L0').get(0)?.delimiter).to.equal(':');
      expect(labelMaker('a', ':').at(9, 'b').get(9)?.delimiter).to.equal(':');
    });

    const permutations = (values: number[]): number[][] =>
      values.length === 0
        ? [[]]
        : values.flatMap((value) =>
            permutations(values.filter((other) => other !== value)).map((rest) => [value, ...rest]),
          );
    const orders = permutations([0, 1, 2, 3]);

    it(`should try all 24 fill orders`, () => {
      expect(orders).to.have.lengthOf(24);
    });

    it.each(orders)(`should fill positions in the order %i, %i, %i, %i`, (...order) => {
      const filled = order.reduce<LabelMaker>((maker, n) => maker.at(n, `L${n}`), labelMaker);

      expect(`${filled}`).to.equal('L0|L1|L2|L3');
    });
  });

  describe(`very large positions`, () => {
    const max = labelMaker('a').at(Number.MAX_SAFE_INTEGER, 'X');

    it(`should render and resolve them`, () => {
      expect(`${max}`).to.equal('a|X');
      expect(max.get(-1)?.label).to.equal('X');
      expect(max.labels()).to.have.lengthOf(2);
    });

    it(`should refuse to push a label past the largest safe position`, () => {
      expect(() => max.at(0, 'Y')).to.throw(RangeError);
      expect(() => max('Y')).to.throw(RangeError);
      expect(() => max.after(-1, 'Y')).to.throw(RangeError);
    });
  });

  describe(`invalid positions`, () => {
    describe.each([
      ['a:b>c', abc],
      ['the empty label maker', labelMaker],
    ])(`on %s`, (_name, maker) => {
      it.each([NaN, 0.5, Infinity, -Infinity, 2 ** 53])(`should refuse %d`, (position) => {
        expect(() => maker.at(position, 'X')).to.throw(RangeError);
        expect(() => maker.before(position, 'X')).to.throw(RangeError);
        expect(() => maker.after(position, 'X')).to.throw(RangeError);
        expect(() => maker.get(position)).to.throw(RangeError);
        expect(() => maker.remove(position)).to.throw(RangeError);
        expect(() => maker.replace(position, 'X')).to.throw(RangeError);
      });
    });
  });

  describe(`returned labels`, () => {
    it(`should not expose internal state`, () => {
      const label = labelMaker('a')('b');

      label.get(0)!.label = 'changed';
      label.labels()[0]!.label = 'changed';

      expect(`${label}`).to.equal('a|b');
    });
  });
});

describe(`Whole-label settings`, () => {
  const end = labelMaker('a')('b', { appendDelimiter: '!' });

  it(`should outlive the segment they were passed with`, () => {
    expect(`${end.replace(-1, 'X')}`).to.equal('a|X!');
    expect(`${end.remove(-1)}`).to.equal('a!');
  });

  it(`should apply wherever they were set`, () => {
    expect(`${labelMaker('a')('b').at(0, 'X', { appendDelimiter: '!' })}`).to.equal('X|a|b!');
    expect(`${labelMaker('a')('b').replace(0, 'X', { prependDelimiter: '#' })}`).to.equal('#X|b');
  });

  it(`should use the last delimiter for a prefix or suffix without text`, () => {
    const options: LabelerOptions = { includePrependedDelimiter: true, includeFinalDelimiter: true };

    expect(`${labelMaker('a', ':')('b', { ...options, delimiter: '>' })}`).to.equal('>a:b>');
  });

  it.each(['delimiter', 'appendDelimiter', 'prependDelimiter'])(
    `should store %s as a string when it is not one`,
    (name) => {
      const options = (value: unknown) => ({ [name]: value }) as unknown as LabelerOptions;

      expect(`${labelMaker('a', options(Symbol('x')))('b')}`).to.include('Symbol(x)');
      expect(`${labelMaker('a', { ...options(5), onDelimiter: 'escape' })('b5')}`).to.include('b\\5');
    },
  );

  it(`should treat a false prefix or suffix as none`, () => {
    const options = { appendDelimiter: false, prependDelimiter: false } as unknown as LabelerOptions;

    expect(`${labelMaker('a', options)('false', { onDelimiter: 'throw' })}`).to.equal('a|false');
  });

  it(`should be reset by clear`, () => {
    expect(`${end.clear()('z')}`).to.equal('z');
  });

  it.each<LabelerOptions>([
    { appendDelimiter: '!' },
    { includeFinalDelimiter: true },
    { includePrependedDelimiter: true },
  ])(`should render nothing without segments: %o`, (options) => {
    expect(`${labelMaker('a', options).remove(0)}`).to.equal('');
  });

  it(`should still apply to the next segment after the last one is removed`, () => {
    expect(`${labelMaker('a', { appendDelimiter: '!' }).remove(0)('z')}`).to.equal('z!');
  });

  it(`should not be shared between labels made from the same label maker`, () => {
    expect(`${end('c', { appendDelimiter: '?' })}`).to.equal('a|b|c?');
    expect(`${end}`).to.equal('a|b!');
  });

  it(`should treat undefined options like missing ones`, () => {
    const missing = { delimiter: undefined } as unknown as LabelerOptions;
    const missingSettings = {
      appendDelimiter: undefined,
      includeFinalDelimiter: undefined,
    } as unknown as LabelerOptions;

    expect(`${labelMaker('a', ':')('b', missing)('c')}`).to.equal('a:b:c');
    expect(`${end('c', missingSettings)}`).to.equal('a|b|c!');
  });

  it(`should not change when an options object changes later`, () => {
    const options: LabelerOptions = { delimiter: ':', appendDelimiter: '!' };
    const label = labelMaker('a', options)('b');

    options.delimiter = '>';
    options.appendDelimiter = '?';

    expect(`${label}`).to.equal('a:b!');
    expect(`${label('c')}`).to.equal('a:b:c!');
  });
});

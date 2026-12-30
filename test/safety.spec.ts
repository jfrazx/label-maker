import { labelMaker } from '../src';
import type { LabelerOptions, Segment } from '../src';
import { expect } from 'chai';
import { describe, it } from 'vitest';

describe(`Missing segments`, () => {
  const abc = labelMaker('a')('b')('c');

  describe.each([
    ['null', null],
    ['undefined', undefined],
    ['NaN', NaN],
  ])(`%s`, (_name, value) => {
    const missing = value as unknown as Segment;

    it.each([
      ['a direct call', () => abc(missing), 'position 3'],
      ['at', () => abc.at(1, missing), 'position 1'],
      ['before', () => abc.before(1, missing), 'position 1'],
      ['after', () => abc.after(0, missing), 'position 1'],
      ['replace', () => abc.replace(1, missing), 'position 1'],
    ])(`should be refused by %s`, (_method, add, position) => {
      expect(add).to.throw(TypeError, position);
    });
  });
});

describe(`Number segments`, () => {
  it(`should be stored as strings`, () => {
    const label = labelMaker('a', ':')(0);

    expect(`${label}`).to.equal('a:0');
    expect(label.get(1)?.label).to.equal('0');
    expect(label.replace(0, 7).get(0)?.label).to.equal('7');
  });
});

describe(`onEmpty`, () => {
  it(`should keep empty segments by default`, () => {
    expect(`${labelMaker('a', ':')('')('c')}`).to.equal('a::c');
  });

  it(`should refuse a later empty segment`, () => {
    const label = labelMaker('a', { onEmpty: 'throw' });

    expect(() => label('')).to.throw(RangeError, 'position 1');
    expect(() => label('b').replace(0, '')).to.throw(RangeError, 'position 0');
  });

  it(`should refuse an empty segment that is already there`, () => {
    expect(() => labelMaker('')('b', { onEmpty: 'throw' })).to.throw(RangeError, 'position 0');
  });

  it(`should count gaps in the position it reports`, () => {
    expect(() => labelMaker('a').at(5, '')('c', { onEmpty: 'throw' })).to.throw(
      RangeError,
      'position 5',
    );
  });

  it.each(['thorw', null])(`should refuse the unknown mode %o`, (onEmpty) => {
    expect(() => labelMaker('a', { onEmpty } as unknown as LabelerOptions)).to.throw(
      TypeError,
      'onEmpty',
    );
  });

  it(`should inherit when undefined`, () => {
    const missing = { onEmpty: undefined } as unknown as LabelerOptions;

    expect(() => labelMaker('a', { onEmpty: 'throw' })('b', missing)('')).to.throw(RangeError);
  });

  it(`should be reset by clear`, () => {
    expect(() => labelMaker('a', { onEmpty: 'throw' }).clear()('')).to.not.throw();
  });
});

describe(`onDelimiter`, () => {
  type Mode = 'throw' | 'escape';
  const key = (delimiter: string, onDelimiter: Mode) => labelMaker('a', { delimiter, onDelimiter });

  it(`should allow delimiters in segments by default`, () => {
    expect(`${labelMaker('a', ':')('b:c\\')}`).to.equal('a:b:c\\');
  });

  it.each(['esacpe', null])(`should refuse the unknown mode %o`, (onDelimiter) => {
    expect(() => labelMaker('a', { onDelimiter } as unknown as LabelerOptions)).to.throw(
      TypeError,
      'onDelimiter',
    );
  });

  it(`should inherit when undefined`, () => {
    const missing = { onDelimiter: undefined } as unknown as LabelerOptions;

    expect(`${key(':', 'escape')('b', missing)('c:d')}`).to.equal('a:b:c\\:d');
  });

  describe(`escape`, () => {
    it(`should escape delimiters and the escape character`, () => {
      expect(`${key(':', 'escape')('b:c')}`).to.equal('a:b\\:c');
      expect(`${key(':', 'escape')('b')('c')}`).to.equal('a:b:c');
      expect(`${key(':', 'escape')('b\\')}`).to.equal('a:b\\\\');
    });

    it.each(['.', '*', '|'])(`should match %s literally`, (delimiter) => {
      expect(`${key(delimiter, 'escape')('bc')}`).to.equal(`a${delimiter}bc`);
      expect(`${key(delimiter, 'escape')(`b${delimiter}c`)}`).to.equal(`a${delimiter}b\\${delimiter}c`);
    });

    it(`should keep the original text in get and labels`, () => {
      expect(key(':', 'escape')('b:c').get(1)?.label).to.equal('b:c');
      expect(key(':', 'escape')('b:c').labels()[1]?.label).to.equal('b:c');
    });

    it(`should escape a delimiter that starts at the end of a segment`, () => {
      const options: LabelerOptions = { delimiter: '::', onDelimiter: 'escape' };

      expect(`${labelMaker('a:', options)('b')}`).to.equal('a\\:::b');
      expect(`${labelMaker('a', options)(':b')}`).to.equal('a:::b');
    });

    it(`should apply to segments that are already there`, () => {
      expect(`${labelMaker('a:b', ':')('c', { onDelimiter: 'escape' })}`).to.equal('a\\:b:c');
    });

    it(`should escape a prefix and suffix, whether or not they are rendered`, () => {
      const options: LabelerOptions = {
        appendDelimiter: '!',
        prependDelimiter: '#',
        onDelimiter: 'escape',
      };

      expect(`${labelMaker('a!b#c', options)}`).to.equal('#a\\!b\\#c!');
      expect(
        `${labelMaker('a!b#c', { ...options, includeFinalDelimiter: false, includePrependedDelimiter: false })}`,
      ).to.equal('a\\!b\\#c');
    });

    it(`should be reset by clear`, () => {
      expect(`${key(':', 'escape').clear()('a:b', ':')('c')}`).to.equal('a:b:c');
    });
  });

  describe(`throw`, () => {
    it(`should give the position of the segment and not its text`, () => {
      expect(() => key(':', 'throw')('b:c')).to.throw(RangeError, 'position 1');
      expect(() => key(':', 'throw')('secret:1'))
        .to.throw(RangeError)
        .with.property('message')
        .that.does.not.include('secret');
    });

    it.each([
      [
        'a delimiter that starts at the end of a segment',
        () => labelMaker('a:', { delimiter: '::', onDelimiter: 'throw' }),
        'position 0',
      ],
      [
        'a segment that is already there',
        () => labelMaker('a:b', ':')('c', { onDelimiter: 'throw' }),
        'position 0',
      ],
      [
        'a segment that contains a newly added delimiter',
        () => key(';', 'throw')('b:c').at(0, 'x', ':'),
        'position 2',
      ],
      [
        'a segment after a gap',
        () => labelMaker('a', ':').at(5, 'b:c')('d', { onDelimiter: 'throw' }),
        'position 5',
      ],
      [
        'a segment that contains the suffix',
        () => labelMaker('a!', { appendDelimiter: '!', onDelimiter: 'throw' }),
        'position 0',
      ],
    ])(`should refuse %s`, (_name, build, position) => {
      expect(build).to.throw(RangeError, position);
    });

    it(`should accept segments without a delimiter`, () => {
      expect(`${key('\\', 'throw')('b')}`).to.equal('a\\b');
      expect(`${key(' - ', 'throw')('New York')}`).to.equal('a - New York');
    });
  });

  describe(`unsafe delimiters`, () => {
    it.each<Mode>(['throw', 'escape'])(`should refuse an empty delimiter with %s`, (mode) => {
      expect(() => key('', mode)).to.throw(RangeError);
      expect(() => key(':', mode)('b', '')).to.throw(RangeError);
    });

    it(`should refuse a delimiter that contains the escape character with escape`, () => {
      expect(() => key(':\\', 'escape')).to.throw(RangeError);
      expect(() => labelMaker('a', { appendDelimiter: '\\', onDelimiter: 'escape' })).to.throw(
        RangeError,
      );
    });
  });

  it.each<Mode>(['throw', 'escape'])(`should handle a very long segment quickly with %s`, (mode) => {
    const long = 'x'.repeat(100_000);
    const start = performance.now();

    let label = labelMaker('0', { delimiter: ':', onDelimiter: mode });
    for (let i = 1; i < 20; i++) {
      label = label(i);
    }
    const text = `${label(long)}`;

    expect(performance.now() - start).to.be.below(1000);
    expect(text.endsWith(`:19:${long}`)).to.be.true;
  });

  describe(`collisions`, () => {
    const texts = (alphabet: string[], maxLength: number): string[] =>
      maxLength === 0
        ? ['']
        : ['', ...texts(alphabet, maxLength - 1).flatMap((text) => alphabet.map((char) => text + char))];

    const lists = (options: string[], length: number): string[][] =>
      length === 0
        ? [[]]
        : lists(options, length - 1).flatMap((list) => options.map((option) => [...list, option]));

    describe.each<{ delimiters: [string, string, string] }>([
      { delimiters: [':', ':', ':'] },
      { delimiters: ['::', '::', '::'] },
      { delimiters: [':', '::', '>'] },
      { delimiters: ['::', ':', '::'] },
      { delimiters: [':>', '>', ':'] },
      { delimiters: ['aba', 'aba', 'aba'] },
    ])(`with $delimiters`, ({ delimiters }) => {
      const alphabet = [...new Set(['a', '\\', ':', ...delimiters.join('')])];
      const segmentLists = [
        ...lists(texts(alphabet, 3), 1),
        ...lists(texts(alphabet, 3), 2),
        ...lists(texts(alphabet, 2), 3),
      ];

      const build = (segments: string[], options: LabelerOptions): string | undefined => {
        try {
          return segments
            .reduce(
              (maker, segment, i) => maker(segment, { ...options, delimiter: delimiters[i]! }),
              labelMaker,
            )
            .toString();
        } catch (error) {
          if (error instanceof RangeError) {
            return undefined;
          }
          throw error;
        }
      };

      // A prefix without text is left out. It uses the last segment's delimiter, so it isn't fixed.
      const outer: LabelerOptions[] = [
        {},
        { includeFinalDelimiter: true },
        { appendDelimiter: '::' },
        { prependDelimiter: '::' },
        { appendDelimiter: ':', prependDelimiter: ':' },
      ];
      const settings = outer.flatMap((options): LabelerOptions[] => [
        { ...options, onDelimiter: 'throw' },
        { ...options, onDelimiter: 'escape' },
      ]);

      it.each(settings)(`should give no two labels the same string with %o`, (options) => {
        const seen = new Map<string, string[]>();
        const collisions: unknown[] = [];

        for (const segments of segmentLists) {
          const text = build(segments, options);
          if (text === undefined) {
            continue;
          }

          const other = seen.get(text);
          if (other) {
            collisions.push({ text, segments, other });
          }
          seen.set(text, segments);
        }

        expect(collisions.slice(0, 3)).to.deep.equal([]);
        expect(seen.size).to.be.above(500);
      });
    });
  });
});

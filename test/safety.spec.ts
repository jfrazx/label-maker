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

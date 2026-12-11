import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = value => typeof value === 'string' && value.trim().length > 0;
const positive = value => Number.isFinite(value) && value > 0;
const currency = value => typeof value === 'string' && /^[A-Z]{3}$/.test(value);
const day = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const timestamp = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value) &&
  day(value.slice(0, 10)) && Number.isFinite(Date.parse(value));

export function validateData(file, data, { allowLegacy = false } = {}) {
  const expect = (condition, field, reason) => {
    if (!condition) throw new Error(`${file}.${field}: ${reason}`);
  };
  const unique = (values, field) => expect(new Set(values).size === values.length, field, 'duplicate identifier');
  expect(record(data), '$', 'expected an object');
  const legacy = allowLegacy && file !== 'funds.json' && !Object.hasOwn(data, 'schemaVersion');
  expect(data.schemaVersion === 1 || legacy, 'schemaVersion', 'expected version 1');
  expect(timestamp(data.updatedAt) || (file === 'funds.json' && day(data.updatedAt)), 'updatedAt', 'invalid date');

  if (file === 'funds.json') {
    expect(Array.isArray(data.tickers) && data.tickers.length > 0 && data.tickers.every(string), 'tickers', 'expected nonempty ticker list');
    unique(data.tickers, 'tickers');
    for (const section of ['market', 'nav', 'history']) {
      expect(record(data[section]), section, 'expected an object');
      for (const [ticker, row] of Object.entries(data[section])) {
        const field = `${section}.${ticker}`;
        expect(record(row), field, 'expected an object');
        expect(currency(row.currency), field + '.currency', 'invalid currency code');
        expect(string(row.source), field + '.source', 'missing source');
        expect(day(row.asOf) || (section === 'market' && timestamp(row.asOf)), field + '.asOf', 'invalid date');
        if (section === 'history') {
          expect(record(row.returns), field + '.returns', 'expected an object');
          for (const period of ['m1', 'm6', 'y1']) {
            const value = row.returns[period];
            expect(value === null || Number.isFinite(value), field + '.returns.' + period, 'expected a finite number or null');
          }
        } else {
          const key = section === 'market' ? 'price' : 'value';
          expect(positive(row[key]), field + '.' + key, 'expected a positive number');
        }
      }
    }
  } else if (file === 'market-rates.json') {
    expect(record(data.rusfar), 'rusfar', 'expected an object');
    expect(data.rusfar.code === 'RUSFAR', 'rusfar.code', 'expected RUSFAR');
    expect(positive(data.rusfar.value), 'rusfar.value', 'expected a positive number');
    expect(day(data.rusfar.valueDate), 'rusfar.valueDate', 'invalid date');
    expect(string(data.rusfar.source), 'rusfar.source', 'missing source');
  } else if (file === 'dcm.json') {
    expect(string(data.source), 'source', 'missing source');
    expect(Array.isArray(data.placements), 'placements', 'expected an array');
    for (const [index, placement] of data.placements.entries()) {
      const field = `placements[${index}]`;
      expect(record(placement), field, 'expected an object');
      for (const key of ['id', 'issuer']) expect(string(placement[key]), field + '.' + key, 'expected nonempty text');
      expect(currency(placement.currency), field + '.currency', 'invalid currency code');
      if (placement.sourceId !== undefined) expect(string(placement.sourceId), field + '.sourceId', 'expected nonempty text');
    }
    unique(data.placements.map(row => row.id), 'placements.id');
    unique(data.placements.map(row => row.sourceId || row.id), 'placements.sourceId');
  } else {
    throw new Error(`Unknown data file: ${file}`);
  }
}

// Validate the whole batch before staging any replacements, then replace each file atomically.
export async function writeDataBatch(entries) {
  const staged = entries.map(({ file, target, data }) => {
    validateData(file, data);
    return { target, temp: new URL(target.href + '.' + randomUUID() + '.tmp'), body: JSON.stringify(data, null, 2) + '\n' };
  });
  try {
    for (const { temp, body } of staged) await fs.writeFile(temp, body, { flag: 'wx' });
    for (const { temp, target } of staged) await fs.rename(temp, target);
  } finally {
    await Promise.all(staged.map(({ temp }) => fs.rm(temp, { force: true })));
  }
}

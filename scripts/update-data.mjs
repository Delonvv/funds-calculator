import { writeDataBatch } from './data-schema.mjs';
import fs from 'node:fs/promises';

const FILE = new URL('../funds.json', import.meta.url);
const MARKET_FILE = new URL('../market-rates.json', import.meta.url);
const data = JSON.parse(await fs.readFile(FILE, 'utf8'));
const removedTickers = ['TSEC','TIRA'];
const tickers = (Array.isArray(data.tickers) ? data.tickers : []).filter(t=>!removedTickers.includes(t));
data.tickers=tickers;for(const key of ['market','nav','history'])if(data[key])for(const ticker of removedTickers)delete data[key][ticker];
let observations = 0;
const skippedHistory = new Set(['TPAY', 'TGLD']);

const iso = d => d.toISOString().slice(0, 10);
const now = new Date();
const from = new Date(now);
from.setUTCFullYear(from.getUTCFullYear() - 1);
from.setUTCDate(from.getUTCDate() - 45);

function targetDate(months) {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return iso(d);
}

function nearestOnOrBefore(candles, date) {
  const eligible = candles.filter(x => x.date <= date);
  return eligible.length ? eligible[eligible.length - 1] : null;
}

async function getJson(url) {
  const response = await fetch(url, {headers: {'user-agent': 'funds-calculator-weekly/1.0'}});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function updateTicker(ticker) {
  // New funds: RUB quotes on TQBR; reject observations before their trading start.
  const firstTradeDate={TCNY:'2026-11-12'}[ticker];
  const boardPath=firstTradeDate?'/boards/TQBR':'';
  if(firstTradeDate&&data.history?.[ticker]?.asOf<firstTradeDate)delete data.history[ticker];
  const marketUrl = `https://iss.moex.com/iss/engines/stock/markets/shares${boardPath}/securities/${encodeURIComponent(ticker)}.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,LAST,MARKETPRICE,SYSTIME`;
  const marketJson = await getJson(marketUrl);
  const row = marketJson.marketdata?.data?.find(r => r[1] != null || r[2] != null);
  const price = row ? Number(row[1] ?? row[2]) : NaN;
  if (Number.isFinite(price) && price > 0) {
    observations++;
    const observedAt = row[3];
    data.market[ticker] = {
      price,
      currency: 'RUB',
      asOf: /^\d{2}:\d{2}:\d{2}$/.test(observedAt) ? iso(now) + ' ' + observedAt : observedAt || new Date().toISOString(),
      source: 'https://www.moex.com/'
    };
  }

  if (skippedHistory.has(ticker)) return;
  const candlesUrl = `https://iss.moex.com/iss/engines/stock/markets/shares${boardPath}/securities/${encodeURIComponent(ticker)}/candles.json?iss.meta=off&from=${iso(from)}&interval=24&candles.columns=close,end`;
  const candlesJson = await getJson(candlesUrl);
  const candles = (candlesJson.candles?.data || [])
    .map(r => ({close: Number(r[0]), date: String(r[1]).slice(0, 10)}))
    .filter(x => Number.isFinite(x.close) && x.close > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && (!firstTradeDate||x.date>=firstTradeDate))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (candles.length < 2) return;
  const latest = candles[candles.length - 1];
  const returns = {};
  for (const [key, months] of [['m1', 1], ['m6', 6], ['y1', 12]]) {
    const base = nearestOnOrBefore(candles, targetDate(months));
    returns[key] = base ? Number((((latest.close / base.close) - 1) * 100).toFixed(2)) : null;
  }
  observations++;
  data.history[ticker] = {
    source: `https://www.moex.com/ru/issue.aspx?code=${encodeURIComponent(ticker)}`,
    asOf: latest.date,
    currency: 'RUB',
    returns,
    basis: 'Изменение биржевой цены; выплаты не добавлены'
  };
}

const failures = [];
for (const ticker of tickers) {
  try {
    await updateTicker(ticker);
  } catch (error) {
    failures.push(`${ticker}: ${error.message}`);
  }
}

if (observations === 0) {
  throw new Error('funds.json: no fresh market or history observations; previous data preserved' +
    (failures.length ? '\n' + failures.join('\n') : ''));
}
data.schemaVersion ??= 1;
data.updatedAt = iso(now);
data.lastRun = new Date().toISOString();
data.failedTickers = failures;
const fundsEntry = { file: 'funds.json', target: FILE, data };

const rusfarUrl = 'https://iss.moex.com/iss/engines/stock/markets/index/securities/RUSFAR.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,CURRENTVALUE,LASTVALUE,TRADEDATE,SYSTIME';
const rusfarJson = await getJson(rusfarUrl).catch(error => {
  throw new Error(`market-rates.json.rusfar: ${error.message}`, { cause: error });
});
const row = rusfarJson.marketdata?.data?.find(r => r[0] === 'RUSFAR');
const value = row ? Number(row[1] ?? row[2]) : NaN;
const valueDate = row ? String(row[3] || row[4] || '').slice(0, 10) : '';
if (!Number.isFinite(value) || value <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(valueDate)) {
  throw new Error('market-rates.json.rusfar: MOEX returned no valid RUSFAR value');
}
const marketRates = {
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
  rusfar: {
    code: 'RUSFAR',
    value,
    valueDate,
    source: 'https://iss.moex.com/iss/engines/stock/markets/index/securities/RUSFAR.json'
  }
};
await writeDataBatch([fundsEntry, { file: 'market-rates.json', target: MARKET_FILE, data: marketRates }]);
console.log(`RUSFAR: ${value}% as of ${valueDate}`);
console.log(`Processed ${tickers.length} fund tickers; total warnings: ${failures.length}`);
if (failures.length) console.log(failures.join('\n'));

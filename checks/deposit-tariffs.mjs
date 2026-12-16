import {assert,close,json} from './core.mjs';
import {validDepositRates,depositTariff} from '../scripts/deposit-rates.mjs';
export async function depositTariffChecks(check){
 await check('finance/deposit-tariffs','Тарифная таблица: все сроки, пополнение и отсутствие выдуманных ставок',async()=>{
  const config=await json('deposit-rates.json');assert(validDepositRates(config),'Invalid configured tariff');
  const expected=[12,12.3,12.3,12.5,12.5,12.8,12.8,12.8,12.8,12.8,12.8,13.5,13.5,13.5,13.5,13.5,13.5,14,14,14,14,14,14,14.3];
  const topups=[null,9,9,9,9,9,8,8,8,8,8,8,7,7,7,7,7,7,7,7,7,7,7,7];
  for(let term=1;term<=24;term++){
   assert(depositTariff(config,{term}).rate===expected[term-1],'Wrong non-replenishable rate at '+term);
   assert(depositTariff(config,{term,replenishable:true}).rate===topups[term-1],'Wrong replenishable rate at '+term);
  }
  for(const term of [0,1.5,25,36,NaN])assert(depositTariff(config,{term}).rate===null,'Invented tariff outside table');
  assert(depositTariff(config,{term:180,unit:'days'}).rate===null,'Days converted to invented month');
  for(const patch of [{currency:'USD'},{basis:'effective'},{rows:[]},{rows:[{...config.rows[0],nonReplenishable:'12'}]},{rows:config.rows.slice(1)}])assert(!validDepositRates({...config,...patch}),'Malformed tariff accepted');
 });
}
export async function depositTariffBrowserChecks(test){
 await test('browser/deposit-tariffs','Вклад: автоматическая ставка по сроку и пополнению, ручная правка',async p=>{
  await p.evaluate(()=>showProductPage('deposit'));
  await p.waitForFunction(()=>document.querySelector('#depositAnnualRate').value==='13.5');
  await p.locator('[data-deposit-months="6"]').click();assert(await p.locator('#depositAnnualRate').inputValue()==='12.8','6m tariff wrong');
  await p.locator('#depositTopupEnabled').check();assert(await p.locator('#depositAnnualRate').inputValue()==='9','6m topup tariff wrong');
  await p.locator('#depositAnnualRate').fill('13.7');await p.locator('#depositAmount').fill('200000');assert(await p.locator('#depositAnnualRate').inputValue()==='13.7','Manual rate lost on amount');
  await p.evaluate(()=>pageDataRefresh.refresh('deposit'));assert(await p.locator('#depositAnnualRate').inputValue()==='13.7','Manual rate lost on refresh');
  await p.locator('[data-deposit-months="12"]').click();assert(await p.locator('#depositAnnualRate').inputValue()==='8','New term did not restore tariff');
  await p.locator('[data-deposit-months="1"]').click();assert(await p.locator('#depositAnnualRate').inputValue()==='','Missing topup tariff replaced with a number');assert(await p.locator('#depositProfit').innerText()==='—','Result shown for missing tariff');
  await p.locator('#depositAnnualRate').fill('10');assert(await p.locator('#depositProfit').innerText()!=='—','Manual scenario unavailable');
  await p.locator('#depositUnit').selectOption('days');assert(await p.locator('#depositAnnualRate').inputValue()==='','Invented standalone day tariff');
 });
 await test('browser/comparison-deposit-tariffs','Все сравнения: единая таблица ставок, редактирование и обновление',async p=>{
  await p.evaluate(()=>productRatesReady);await p.locator('[data-fund-ticker="TMON"] .calc').click();
  await p.locator('[data-calc-months="3"]').click();assert(await p.locator('#depositRate').inputValue()==='12.3','Fund 3m tariff wrong');
  await p.locator('#depositRate').fill('15');await p.locator('#initial').fill('800000');assert(await p.locator('#depositRate').inputValue()==='15','Manual fund rate reset');
  await p.locator('[data-calc-months="6"]').click();assert(await p.locator('#depositRate').inputValue()==='12.8','Fund 6m tariff wrong');
  await p.keyboard.press('Escape');
  for(const [page,prefix,term,rate] of [['taccount','tacc',5,'12.5'],['taccount','tacc',3,'12.3'],['investloan','loan',12,'13.5']]){
   await p.evaluate(name=>showProductPage(name),page);await p.locator('#'+prefix+'Term').selectOption('months:'+term);assert(await p.locator('#'+prefix+'DepositRate').inputValue()===rate,page+' tariff wrong');
   await p.locator('#'+prefix+'DepositRate').fill('14.8');await p.evaluate(name=>pageDataRefresh.refresh(name),page);assert(await p.locator('#'+prefix+'DepositRate').inputValue()==='14.8',page+' manual override lost');
  }
  await p.evaluate(()=>showProductPage('spk'));await p.locator('#spkTerm').fill('3');assert(await p.locator('#spkDepositRate').inputValue()==='12.3','SPK 3m tariff wrong');
  await p.locator('#spkDepositRate').fill('14.2');await p.locator('#spkAmount').fill('200000');assert(await p.locator('#spkDepositRate').inputValue()==='14.2','Manual SPK rate reset');
  await p.locator('#spkTerm').fill('12');assert(await p.locator('#spkDepositRate').inputValue()==='13.5','SPK 12m tariff wrong');
  const next=await json('deposit-rates.json');next.rows.find(row=>row.fromMonths<=12&&row.toMonths>=12).nonReplenishable=10.7;
  await p.route('**/deposit-rates.json?*',r=>r.fulfill({json:next}));await p.evaluate(()=>pageDataRefresh.refresh('spk'));
  assert(await p.locator('#spkDepositRate').inputValue()==='10.7','Fresh config not applied');assert(await p.locator('#loanDepositRate').inputValue()==='14.8','Fresh config overwrote manual loan rate');
  await p.locator('.spk-unit [data-unit="days"]').click();assert((await p.locator('#spkDepositRateTariffNote').innerText()).includes('сценарная'),'Day scenario presented as tariff');
 });
 await test('browser/deposit-tariff-offline','Недоступная таблица не блокирует ручной расчёт',async p=>{
  await p.route('**/deposit-rates.json?*',r=>r.fulfill({status:503,body:'Unavailable'}));await p.reload({waitUntil:'networkidle'});await p.evaluate(()=>showProductPage('deposit'));
  assert((await p.locator('#depositRateNote').innerText()).includes('не удалось'),'Missing error explanation');await p.locator('#depositAnnualRate').fill('12');assert(await p.locator('#depositProfit').innerText()!=='—','Manual calculation blocked by unavailable JSON');
 });
}

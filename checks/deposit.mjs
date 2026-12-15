import {assert,close} from './core.mjs';
import {projectDeposit,addDepositMonths} from '../scripts/deposit-model.mjs';
export async function depositFinancialChecks(check){
 await check('finance/deposit-compounding','Вклад: простые проценты и капитализация по независимым примерам',()=>{
  const base={amount:1000000,term:12,unit:'months',rate:14};
  close(projectDeposit({...base,cap:'none'}).interest,140000);
  close(projectDeposit({...base,cap:'monthly'}).interest,149342.02920715767);
  let balance=1000000;for(let i=0;i<365;i++)balance+=balance*.14/365;
  close(projectDeposit({...base,cap:'daily'}).total,balance);
  for(const cap of ['none','monthly','daily']){close(projectDeposit({...base,cap,rate:0}).interest,0);close(projectDeposit({...base,cap,amount:0}).total,0);}
  close(projectDeposit({...base,term:10,unit:'days',cap:'none'}).interest,1000000*.14*10/365);
 });
 await check('finance/deposit-topups','Вклад: пополнения со второго месяца и отсутствие двойного счёта',()=>{
  const base={amount:100000,term:3,rate:12,topup:10000};
  const simple=projectDeposit({...base,cap:'none'}),compound=projectDeposit({...base,cap:'monthly'});
  close(simple.invested,120000);close(simple.interest,3300);close(simple.balance,120000);close(simple.total,123300);close(compound.total,123331.1);
  assert(compound.rows[0].contribution===0&&compound.rows[2].contribution===10000,'Topup schedule shifted');
  close(compound.rows.reduce((sum,r)=>sum+r.interest,0),compound.interest);
  close(projectDeposit({...base,term:1,cap:'monthly'}).invested,100000);
 });
 await check('finance/deposit-calendar','Вклад: календарные дни, високосный год и границы ввода',()=>{
  const leap=projectDeposit({amount:100000,term:1,rate:12,cap:'none',calendar:true,startDate:'2024-02-01'});
  assert(leap.days===29&&leap.endDate==='2024-03-01','Leap-year period wrong');close(leap.interest,100000*.12*29/366);
  assert(addDepositMonths(new Date('2024-01-31T00:00:00Z'),1).toISOString().slice(0,10)==='2024-02-29','Month end overflow');
  assert(projectDeposit({amount:100,term:2,rate:12,calendar:true,startDate:'2024-01-31'}).endDate==='2024-03-31','Anchor date drifted');
  const base={amount:100000,term:12,rate:14};
  for(const patch of [{amount:-1},{rate:-1},{rate:101},{term:0},{term:1.5},{topup:Infinity},{calendar:true,startDate:'2026-02-30'}]){let rejected=false;try{projectDeposit({...base,...patch});}catch{rejected=true;}assert(rejected,'Invalid deposit accepted: '+JSON.stringify(patch));}
 });
}
export async function depositBrowserChecks(test){
 await test('browser/deposit-page','Отдельная вкладка Вклад: порядок, капитализация, пополнения, календарь и ошибка',async p=>{
  await p.waitForSelector('[data-page="deposit"]');
  assert(await p.locator('[data-page="pds"]').evaluate(e=>e.nextElementSibling?.dataset.page==='deposit'),'Deposit is not immediately after PDS');
  await p.locator('[data-page="deposit"]').click();assert(await p.locator('#depositPage').isVisible(),'Deposit page not opened');
  const read=async id=>Number((await p.locator('#deposit'+id).textContent()).replace(/[^\d,.-]/g,'').replace(',','.'));
  assert(await p.locator('#depositAnnualRate').inputValue()==='13.5','Default tariff not applied');await p.locator('#depositAnnualRate').fill('14');
  close(await read('Profit'),149342,1);
  await p.locator('#depositScheduleTitle').click();close(await read('Total'),1149342,1);
  assert(!(await p.locator('#depositTopupHeading').isVisible()),'Topup column shown when disabled');
  await p.locator('#depositCapitalization').uncheck();close(await read('Profit'),140000,1);
  await p.locator('#depositAmount').fill('100000');await p.locator('[data-deposit-months="3"]').click();await p.locator('#depositTopupEnabled').check();await p.locator('#depositAnnualRate').fill('12');
  close(await read('Profit'),3300,1);close(await read('Invested'),120000,1);
  assert(await p.locator('#depositSchedule tr').count()===3,'Full schedule rows missing');
  assert(await p.locator('#depositTopupHeading').isVisible(),'Topup column hidden when enabled');
  assert(await p.locator('#depositMonthList .deposit-month').count()===3,'Monthly cards missing');
  await p.locator('#depositAmount').fill('-1');assert(await p.locator('#depositError').isVisible(),'Invalid input not explained');assert(await p.locator('#depositProfit').innerText()==='—','Old result retained for invalid amount');
  await p.locator('#depositAmount').fill('100000');await p.locator('#depositTopupEnabled').uncheck();await p.locator('[data-deposit-months="1"]').click();await p.locator('.deposit-extra>summary').first().click();await p.locator('#depositCalendar').check();await p.locator('#depositStartDate').fill('2024-02-01');close(await read('Profit'),951,1);assert((await p.locator('#depositEnd').innerText()).includes('01.03.2024'),'Calendar end missing');
  await p.reload({waitUntil:'networkidle'});assert(await p.locator('#depositPage').isVisible(),'Direct deposit route not restored');
 });
 await test('browser/deposit-mobile-calculation', 'Вклад: расчёт и капитализация на мобильных ширинах', async page => {
  for (const width of [360, 390, 768]) {
   await page.setViewportSize({ width, height: 900 });
   await page.goto(new URL('#deposit', page.url()).href);
   await page.locator('#depositForm').waitFor();
   await page.locator('#depositAmount').fill('100000');
   await page.locator('#depositTerm').fill('2');
   await page.locator('#depositAnnualRate').fill('12');
   await page.locator('#depositCapitalization').uncheck();
   await page.locator('#depositForm [type="submit"]').click();
   const profit = async () => Number((await page.locator('#depositProfit').innerText()).replace(/[^0-9,-]/g, '').replace(',', '.'));
   close(await profit(), 2000, 1);
   await page.locator('#depositCapitalization').check();
   await page.locator('#depositCap').selectOption('monthly');
   await page.locator('#depositForm [type="submit"]').click();
   close(await profit(), 2010, 1);
   assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Deposit page overflows at ${width}px`);
  }
 });
 await test('browser/deposit-open-calendar','Вклад: разряды при вводе, курсор и полный календарь по раскрытию',async p=>{
  await p.evaluate(()=>showProductPage('deposit'));
  assert(await p.locator('#depositSchedule tr').count()===12,'Initial 12 months not shown');
  const amount=p.locator('#depositAmount');await amount.fill('1234567');assert(await amount.inputValue()==='1 234 567','Thousands not separated while typing');
  await amount.evaluate(e=>e.setSelectionRange(2,2));await p.keyboard.insertText('9');assert(await amount.inputValue()==='19 234 567','Middle edit formatted incorrectly');assert(await amount.evaluate(e=>e.selectionStart)===2,'Caret moved after insertion');
  await p.keyboard.press('Backspace');assert(await amount.inputValue()==='1 234 567','Middle deletion formatted incorrectly');
  await amount.fill('1234567,89');assert(await amount.inputValue()==='1 234 567,89','Decimal amount corrupted');
  await amount.fill('-1000');assert(await amount.inputValue()==='-1 000','Negative sign removed');assert(await p.locator('#depositError').isVisible(),'Negative amount silently accepted');
  await amount.fill('1000000');await p.locator('#depositTerm').fill('36');await p.locator('#depositAnnualRate').fill('12');await p.locator('#depositForm [type=submit]').click();
  await p.locator('#depositScheduleTitle').click();
  assert(await p.locator('#depositMonthList .deposit-month').count()===36,'Monthly strip truncated');
  await p.locator('#depositMonthList').hover();await p.mouse.wheel(0,320);
  await p.waitForFunction(()=>document.querySelector('#depositMonthList').scrollLeft>0);
  assert(await p.locator('#depositSchedule tr').count()===36,'Long calendar truncated');assert(await p.locator('.deposit-calendar .deposit-table-scroll').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'Calendar has hidden vertical rows');
  assert(await p.locator('.deposit-calendar').evaluate(e=>e.getBoundingClientRect().top>=document.querySelector('.deposit-layout').getBoundingClientRect().bottom),'Calendar not below calculator');
  assert((await p.locator('#depositScheduleTotals').textContent()).includes('Итого'),'Schedule total missing');
 });
 await test('browser/catalog-refresh-design','Фонды: тип виден, получение денег в раскрытии, данные и калькулятор сохранены',async p=>{
  const card=p.locator('[data-fund-ticker="TMON"]');assert(await card.locator('.fund-hours').isVisible(),'Trading hours hidden');
  assert((await card.locator(':scope>.facts').innerText()).includes('Тип фонда'),'Fund type missing');assert(!(await card.locator(':scope>.facts').innerText()).includes('Получение денег'),'Settlement still in main summary');
  await card.locator('.fund-conditions>summary').click();await card.locator('.fund-conditions').getByText('Продажа · Т+1',{exact:true}).waitFor();assert(await card.locator('.navValue').isVisible(),'NAV lost');
  await card.locator('.calc').click();await p.locator('[data-calc-months="6"]').click();assert(await p.locator('#term').inputValue()==='6','Quick term not applied');await p.selectOption('#calcFundSelect','TCNY');assert(await p.locator('#term').inputValue()==='6','Fund switch reset term');assert(await p.locator('#rate').inputValue()==='0','Invented TCNY rate');await p.selectOption('#calcDepositCap','monthly');const net=Number((await p.locator('#calcSummaryDeposit').innerText()).replace(/[^\d,.-]/g,'').replace(',','.'));close(net,500000*(Math.pow(1+0.128/12,6)-1)*.87,1);await p.keyboard.press('Escape');
 });
}

import {assert,json} from './core.mjs';
export async function startupChecks(test){
 await test('browser/nonblocking-catalog','Каталог доступен до ответа JSON; фоновое обновление сохраняет поиск и избранное',async page=>{
  const fresh=await json('funds.json');fresh.market.TMON.price=177.77;fresh.nav.TMON.value=123456789;
  let quoteRequests=0;
  await page.route('https://iss.moex.com/**',async route=>{quoteRequests++;await route.fulfill({json:{marketdata:{data:[['TMON',100,100]]}}});});
  let release;const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/funds.json?ts=*',async route=>{await gate;await route.fulfill({json:fresh});});
  try{
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#grid>.card').first().waitFor({state:'visible',timeout:2000});
   assert(await page.locator('#grid>.card').count()===23,'Fallback catalogue incomplete');
   await page.locator('#search').fill('TMON');const card=page.locator('[data-fund-ticker=TMON]');
   await card.locator('[data-favorite]').click();await card.evaluate(e=>{window.startupCard=e;});
   await page.waitForTimeout(1800);assert(quoteRequests===0,'Live quotes started before the initial snapshot settled');release();
   await page.waitForFunction(()=>document.querySelector('[data-q=TMON]').textContent.includes('177,77'));
   assert(await page.locator('#search').inputValue()==='TMON','Search lost on background response');
   assert(await card.evaluate(e=>e===window.startupCard),'Card/focus state recreated');
   assert(await card.locator('[data-favorite]').getAttribute('aria-pressed')==='true','Favorite lost');
   assert((await card.locator('.navValue').getAttribute('title')).includes('123 456 789'),'NAV stayed at fallback snapshot');
   await page.waitForFunction(()=>document.querySelector('[data-q=TMON]').textContent.includes('100'));
  }finally{release();}
 });
 await test('browser/lazy-fund-symbols','Логотипы второстепенных страниц загружаются при открытии раздела',async page=>{
  assert(await page.locator('symbol image[data-src]').count()>0,'All symbol images eagerly loaded');
  await page.evaluate(()=>showProductPage('smart-fixed-income'));
  await page.waitForFunction(()=>{const uses=[...document.querySelectorAll('#smart-fixed-incomePage use[href^="#fund-icon-"]')];return uses.length>0&&uses.every(use=>document.getElementById(use.getAttribute('href').slice(1))?.querySelector('image')?.getAttribute('href'));});
 });
 await test('browser/quote-request-budget','Котировки MOEX сохраняют фоновое обновление с ограничением параллельности',async page=>{
  let started=0,release,firstWave;const gate=new Promise(resolve=>{release=resolve;}),wave=new Promise(resolve=>{firstWave=resolve;});
  await page.route('https://iss.moex.com/**',async route=>{started++;if(started===4)firstWave();await gate;const ticker=new URL(route.request().url()).pathname.split('/').pop().replace('.json','');await route.fulfill({json:{marketdata:{data:[[ticker,100,100]]}}});});
  try{await page.reload({waitUntil:'domcontentloaded'});await wave;await page.waitForTimeout(100);assert(started===4,'Unbounded initial quote requests: '+started);release();await page.waitForFunction(()=>document.querySelector('[data-q=TMON]').textContent.includes('100'));}finally{release();}
 });
}

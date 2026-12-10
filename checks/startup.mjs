import {assert,json} from './core.mjs';
export async function startupChecks(test){
 for(const theme of ['brand','dark'])await test('browser/early-paint-'+theme,'Первый экран виден до вспомогательных CSS и скриптов: '+theme,async page=>{
  await page.evaluate(value=>localStorage.setItem('funds-theme-v2',value),theme);
  const paths=new Set(['/assets/pds.css','/assets/strategy-2026.css','/premium/styles.css','/scripts/page-data-refresh.js','/scripts/fund-reference-20261014.js']);
  let release;const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/*',async route=>{if(paths.has(new URL(route.request().url()).pathname)){await gate;await route.continue();}else await route.fallback();});
  try{
   await page.reload({waitUntil:'commit'});
   await page.locator('#fundsPage h1').waitFor({state:'visible',timeout:4000});
   await page.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length>0,null,{timeout:4000});
   const expected=theme==='dark'?'rgb(45, 50, 56)':'rgb(245, 238, 229)';
   assert(await page.locator('html').evaluate(e=>getComputedStyle(e).backgroundColor)===expected,'Wrong initial canvas color');
   await page.locator('#themeToggle').click();
   release();await page.locator('#grid>.card').first().waitFor();
   await page.waitForFunction(value=>document.documentElement.dataset.theme===value,theme==='brand'?'dark':'brand');
   await page.waitForFunction(()=>['pdsStyles','strategyStyles','premiumStyles'].every(id=>document.getElementById(id).media==='all'));
  }finally{release();}
 });
 for(const [route,id,file,selector] of [['pds','pdsStyles','assets/pds.css','#pdsPage'],['smart-strategy','strategyStyles','assets/strategy-2026.css','#smart-strategyPage'],['premium','premiumStyles','premium/styles.css','#premiumPage']])await test('browser/critical-style-'+route,'Прямая ссылка загружает стили своего раздела до его отображения: '+route,async page=>{
  let release;const gate=new Promise(resolve=>{release=resolve;});await page.route('**/'+file+'?*',async request=>{await gate;await request.continue();});
  try{
   const url=new URL(page.url());url.hash=route;url.searchParams.set('criticalStyle',route);await page.goto(url.href,{waitUntil:'commit'});
   await page.waitForFunction(value=>document.getElementById(value)?.media==='all',id,{timeout:4000});
   assert(await page.locator('html').getAttribute('data-entry-route')!==null,'Default funds content can flash on a direct route');
   release();await page.locator(selector).waitFor({state:'visible'});await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-entry-route'));
  }finally{release();}
 });

 await test('browser/nonblocking-catalog','Каталог доступен до ответа JSON; фоновое обновление сохраняет поиск и избранное',async page=>{
  const fresh=await json('funds.json');fresh.market.TMON.price=177.77;fresh.nav.TMON.value=123456789;
  let quoteRequests=0;
  await page.route('https://iss.moex.com/**',async route=>{quoteRequests++;await route.fulfill({json:{marketdata:{data:[['TMON',100,100]]}}});});
  let release;const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/funds.json?ts=*',async route=>{await gate;await route.fulfill({json:fresh});});
  try{
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#grid>.card').first().waitFor({state:'visible',timeout:2000});
   assert(await page.locator('#grid>.card').count()===22,'Fallback catalogue incomplete');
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

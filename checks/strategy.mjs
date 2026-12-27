import {assert} from './core.mjs';
export async function strategyChecks(test, origin) {
  const view=(p,i)=>p.locator('.s27head [data-view="'+i+'"]').click();
  await test('browser/strategy-navigation','Стратегия 2027, меню и переход к расчёту',async p=>{
    assert(await p.evaluate(()=>performance.getEntriesByType('resource').every(x=>!x.name.includes('strategy-2027.json'))),'Premature load');
    const btn=p.locator('[data-smart-page="strategy"]');
    assert(await btn.evaluate(el=>el.previousElementSibling.dataset.smartPage==='model' && el.nextElementSibling.classList.contains('smart-sales-divider') && el.textContent.includes('2027')),'Menu broken');
    await p.goto(origin+'/#smart-strategy',{waitUntil:'networkidle'});
    await p.locator('.s27metrics').waitFor();
    assert(await p.locator('.product-page.active').count()===1,'Duplicated page');
    for(const width of [1440,768,390,360]){
      await p.setViewportSize({width,height:820});
      await p.evaluate(theme=>window.setTheme(theme),width===390||width===1440?'brand':'dark');
      for(const i of [0,1,2,3]){
        await view(p,i);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+width+' '+i);
        if(i===1)assert((await p.locator('.s27scroll').innerText()).includes('12,75%'),'Rate missing');
        if(i===2)for(const j of [1,2,0])await p.locator('[data-idea="'+j+'"]').click();
      }
    }
    for (const j of [2,1,0]) {
      await p.locator('[data-profile="'+j+'"]').click();
      const weights = await p.locator('.s27row b').evaluateAll(nodes=>nodes.map(el=>parseFloat(el.textContent.replace(',','.'))));
      assert(Math.abs(weights.reduce((a,b)=>a+b,0)-100)<0.001,'Invalid portfolio total');
      assert(!/альтернатив|Как в стратегии|Как в калькуляторе/i.test(await p.locator('.s27grid.wide').innerText()),'Old allocation controls');
    }
    await p.locator('.strategy-model').click();
    assert(await p.locator('#modelProfile').inputValue()==='conservative','Profile mismatch');
    await p.evaluate(()=>showProductPage('smart-strategy'));
    await p.locator('.s27hero').waitFor();
  });
  await test('browser/strategy-retry','Повторная загрузка стратегии',async p=>{
    await p.route('**/strategy-2027.json*',r=>r.fulfill({status:503,body:'Unavailable'}));
    await p.evaluate(()=>showProductPage('smart-strategy'));
    await p.locator('.strategy-retry').waitFor();
    await p.unroute('**/strategy-2027.json*');
    await p.locator('.strategy-retry').click();
    await p.locator('.s27metrics').waitFor();
  });
}

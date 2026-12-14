import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {assert,close,read,json} from './core.mjs';

export async function tiraUpdaterChecks(check){
 await check('finance/removed-tira','Удалённый TIRA не возвращается при обновлении устаревшего снимка',async()=>{
  const live=await json('funds.json');assert(!live.tickers.includes('TIRA'),'Removed ticker is still configured');
  for(const name of ['update-data.mjs','update-funds.mjs']){
   const dir=await fs.mkdtemp(path.join(os.tmpdir(),'removed-tira-'));
   try{
    await fs.mkdir(path.join(dir,'scripts'));await fs.writeFile(path.join(dir,'scripts',name),await read('scripts/'+name));
    await fs.writeFile(path.join(dir,'scripts','data-schema.mjs'),await read('scripts/data-schema.mjs'));
    await fs.writeFile(path.join(dir,'funds.json'),JSON.stringify({tickers:['TIRA','TCNY'],market:{TIRA:{price:10}},nav:{TIRA:{value:100}},history:{TIRA:{asOf:'2025-11-23',returns:{y1:50}}}}));
    await fs.writeFile(path.join(dir,'market-rates.json'),'{}');
    await fs.writeFile(path.join(dir,'mock.mjs'),`globalThis.fetch=async value=>{const u=new URL(value);if(u.href.includes('TIRA'))throw Error('Removed ticker requested');let body;if(u.pathname.includes('/index/'))body={marketdata:{data:[['RUSFAR',14,null,'2026-12-10','2026-12-10 12:00:00']]}};else{if(!u.pathname.includes('/boards/TQBR/'))throw Error('Wrong TCNY board');body=u.pathname.endsWith('/candles.json')?{candles:{data:[[13,'2026-11-12'],[14,'2026-12-10']]}}:{marketdata:{data:[['TCNY',14,null,'2026-12-10 12:00:00']]}};}return{ok:true,json:async()=>body};};`);
    const result=spawnSync(process.execPath,['--import',path.join(dir,'mock.mjs'),path.join(dir,'scripts',name)],{encoding:'utf8',timeout:10000});assert(result.status===0,result.stderr||result.error?.message||'Updater failed');
    const actual=JSON.parse(await fs.readFile(path.join(dir,'funds.json'),'utf8'));
    assert(actual.tickers.length===1&&actual.tickers[0]==='TCNY','Removed ticker survived');
    for(const key of ['market','nav','history'])assert(!('TIRA' in actual[key]),'Removed '+key+' survived');
    assert(actual.market.TCNY.price===14&&actual.failedTickers.length===0,'Other fund update changed');
   }finally{await fs.rm(dir,{recursive:true,force:true});}
  }
 });
}

export async function tiraBrowserChecks(test){
 await test('browser/removed-tira','TIRA отсутствует в каталоге, калькуляторе и прежнем избранном',async p=>{
  assert(await p.locator('#grid>.card').count()===22,'Unexpected catalogue size');
  for(const query of ['TIRA','Ахмадуллина']){await p.locator('#search').fill(query);assert(await p.locator('#grid>.card').count()===0,'Removed fund found by '+query);}
  await p.evaluate(()=>localStorage.setItem('funds-favorites-v1',JSON.stringify(['fund:TIRA','fund:TMON','product:taccount'])));await p.reload({waitUntil:'networkidle'});
  assert(await p.locator('[data-fund-ticker="TIRA"]').count()===0,'Removed card returned');assert(await p.locator('#calcFundSelect option[value=TIRA]').count()===0,'Removed calculator option returned');
  await p.locator('[data-catalog-mode="favorites"]').click();assert(await p.locator('[data-fund-ticker="TMON"]').isVisible(),'Unrelated favorite removed');assert(await p.locator('#ctFavoriteCount').innerText()==='2','Phantom favorite counted');
  assert(JSON.stringify(await p.evaluate(()=>JSON.parse(localStorage.getItem('funds-favorites-v1'))))===JSON.stringify(['fund:TMON','product:taccount']),'Favorite migration removed unrelated entries');
 });
 await test('browser/taccount-terms','Т-Счёт: 2 и 3 месяца, 13,3%, перенос из подбора и верный доход',async p=>{
  await p.evaluate(()=>showProductPage('taccount'));await p.evaluate(()=>productRatesReady);
  assert(await p.locator('#taccTerm option').count()===2,'Obsolete terms remain');assert(await p.locator('#taccTerm').inputValue()==='months:2','Wrong default term');close(Number(await p.locator('#taccRate').inputValue()),13.3);
  await p.locator('#taccAmount').fill('1000000');const before=Number((await p.locator('#taccProductBefore').innerText()).replace(/[^\d,.-]/g,'').replace(',','.'));close(before,1022166.6666666666,1);
  close(Number(await p.locator('#taccDepositRate').inputValue()),12.3);
  await p.locator('#taccTerm').selectOption('months:3');close(Number(await p.locator('#taccRate').inputValue()),13.3);close(Number((await p.locator('#taccProductBefore').innerText()).replace(/[^0-9,.-]/g,'').replace(',','.')),1033250,1);
  await p.evaluate(()=>showProductPage('funds'));await p.locator('#ctPayoutToggle').click();await p.locator('#ctType').selectOption('products');await p.locator('#ctFrequency').selectOption('maturity');await p.locator('#ctApply').click();
  const card=p.locator('#ctRail .ct-product').filter({hasText:'Т‑Счёт'});assert(await card.locator('option').count()===2,'Obsolete selection offers remain');assert((await card.innerText()).includes('13,3'),'Wrong selection rate');await card.locator('.ct-open-product').click();assert(await p.locator('#taccTerm').inputValue()==='months:2','Selection transfer changed term');close(Number(await p.locator('#taccRate').inputValue()),13.3);
 });
}

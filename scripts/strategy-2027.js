(() => {
  'use strict';
  const menu = document.querySelector('.smart-sales-menu');
  const modelButton = menu?.querySelector('[data-smart-page="model"]');
  if (!modelButton || document.getElementById('smart-strategyPage')) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button = document.createElement('button');
  button.type = 'button'; button.dataset.smartPage = 'strategy'; button.innerHTML = '<b>Стратегия 2027</b>';
  modelButton.after(button);
  button.addEventListener('click', () => window.showProductPage('smart-strategy'));
  const page = document.createElement('section');
  page.id = 'smart-strategyPage'; page.className = 'product-page strategy-page'; page.setAttribute('aria-labelledby', 'strategyTitle');
  page.innerHTML = '<div class="strategy-loading" role="status">Загрузка стратегии…</div>';
  const main = document.querySelector('main'), footer = main.querySelector('.product-pages-note');
  if (footer) footer.before(page); else main.append(page);
  const tabs=['Обзор','Сценарии','Идеи','Портфели'];
  const colors=['#f5ba40','#91a17d','#ab7756','#e39163','#bbaaa3','#ffdf85','#575049'];
  let data,loading=false,tab=0,idea=0,profile=1,basis=0;
  const action=(title,i)=>`<button type="button" class="s27action" data-view="${i}">${esc(title)} →</button>`;
  const choices=(labels,key,index)=>`<div class="s27choices">${labels.map((x,i)=>`<button type="button" data-${key}="${i}" aria-pressed="${i===index}">${esc(x)}</button>`).join('')}</div>`;
  const details=([title,lead,more])=>`<details><summary><b>${esc(title)}</b><span>${esc(lead)}</span></summary><p>${esc(more)}</p></details>`;
  const metrics=()=>`<div class="s27metrics">${data.macro.slice(0,5).map(r=>`<div>${esc(r[0])}<strong>${esc(r[2])}</strong></div>`).join('')}</div>`;
  function overview(){
    return metrics()+`<div class="s27grid"><article class="s27hero"><img src="assets/strategy-case.webp" alt=""><b>Базовый сценарий · 60%</b>
      <h2>Больше ликвидности,<br>короче сроки облигаций</h2>
      <p>В консервативном и сбалансированном портфелях аналитики повышают долю денежного рынка. В приоритете короткие и среднесрочные облигации надёжных заёмщиков.</p>
      ${action('Все три сценария',1)} ${action('К портфелям',3)}</article>
      <article><h2>Идеи по активам</h2>${Object.keys(data.ideas).map((name,i)=>details([name,['Короткие и средние сроки.','Выборочно, с учётом готовности к риску.','Для защиты при неблагоприятном сценарии.'][i],data.ideas[name][0][1]])).join('')}${action('Все идеи',2)}</article></div>
      <article>${details(['Что может изменить прогноз','Инфляция, экспорт нефти и решения Банка России',data.watch.map(w=>w[2]).join(' ')])}</article>`;
  }
  function scenarios(){
    return `<div class="s27grid wide"><article><h2>Три сценария на конец 2027 года</h2>
      <div class="s27scroll" tabindex="0"><table><thead><tr>${['Прогноз',...data.scenarios].map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead>
      <tbody>${data.macro.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></div></article>
      <article><h2>Что отслеживать</h2>${data.watch.map(details).join('')}${action('К идеям',2)}</article></div>`;
  }
  function ideas(){
    return choices(Object.keys(data.ideas),'idea',idea)+`<div class="s27grid triple">${Object.values(data.ideas)[idea].map(([title,lead,risk],i)=>`<article><small>0${i+1}</small><h2>${esc(title)}</h2><p>${esc(lead)}</p><details><summary>Подробнее о рисках</summary><p>${esc(risk)}</p></details></article>`).join('')}</div>`+metrics();
  }
  function portfolios(){
    const profiles=window.getStrategyProfiles(),p=profiles[profile];
    const rows=Object.entries(basis?p.assets:{...p.sourceAssets,'Альтернативные инвестиции':5}).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]);
    const sum=rows.reduce((n,r)=>n+r[1],0);
    let pos=0;
    const stops=rows.map(([,v],i)=>`${colors[i]} ${pos}% ${pos+=100*v/sum}%`).join(',');
    return choices(['Консервативный','Сбалансированный','Портфель роста'],'profile',profile)+`<div class="s27grid wide"><article>${choices(['Как в стратегии','Как в калькуляторе'],'basis',basis)}<div class="s27chart">
    <div class="s27pie" aria-hidden="true" style="background:conic-gradient(${stops})"><b>${(basis?p.assets:p.sourceAssets)['Российские акции'].toLocaleString('ru-RU')}%<br>акций</b></div>
    <div>${rows.map(([k,v],i)=>`<div class="s27row"><i style="background:${colors[i]}"></i>${esc(k.replace('Рублевые','Рублёвые'))}<b>${v.toLocaleString('ru-RU')}%</b></div>`).join('')}</div></div>
    <small>${basis?'Расчёт на сайте · 100%':'Доли из PDF, стр. 8. Возможна погрешность округления.'}</small></article>
    <article><h2>Логика стратегии</h2><p>Больше ликвидности в двух защитных профилях. Акции добавляют по мере роста готовности к риску.</p><p><b>В калькуляторе</b><br>${esc(p.basis)}</p>
    <small>${esc(window.getPortfolioNote())}</small><br><button type="button" class="s27action strategy-model">Модельный портфель →</button></article></div>`;
  }
  function render(){
    page.innerHTML=`<small>Умные продажи　/　Стратегия 2027</small><div class="s27head"><h1 id="strategyTitle">Стратегия 2027</h1>${choices(tabs,'view',tab)}</div>
    <p>${['Базовый прогноз на конец 2027 года · вероятность 60%','Проценты в заголовках — вероятности сценариев.','Идеи аналитиков и базовый прогноз на конец 2027 года','Структура портфелей по стратегии Т‑Инвестиций'][tab]}</p>
    ${[overview,scenarios,ideas,portfolios][tab]()}<small>${esc(data.source)} · Прогнозы могут измениться.</small>`;
  }
  const valid=c=>c?.macro?.length===6 && c.macro.every(r=>Array.isArray(r)&&r.length===4) &&
    c.scenarios?.length===3 && Array.isArray(c.watch) && c.watch.length===3 &&
    Object.keys(c.ideas||{}).length===3 && Object.values(c.ideas).every(v=>Array.isArray(v)&&v.length===3) &&
    [...c.watch,...Object.values(c.ideas).flat()].every(r=>Array.isArray(r)&&r.length===3);
  window.pageDataRefresh?.register({pages:['smart-strategy'],file:'strategy-2027.json',current:()=>data,validate:valid,apply:c=>{data=c;render()}});
  async function load(){
    if(data || loading)return;
    loading=true;
    try{
      const response=await fetch('./strategy-2027.json?v=20261227',{cache:'no-store'});
      const c=await response.json();
      if(!response.ok||!valid(c))throw Error('Invalid strategy');
      data=c;render();
    }catch{
      data=null;
      page.innerHTML='<h1 id="strategyTitle">Стратегия 2027</h1><p role="status">Не удалось загрузить стратегию.</p><button class="s27action strategy-retry">Повторить</button>';
    }finally{loading=false}
  }
  page.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.matches('.strategy-retry'))return load();
    if(b.matches('.strategy-model')){
      window.showProductPage('model');
      const select=document.getElementById('modelProfile');
      select.value=window.getStrategyProfiles()[profile].id;
      select.dispatchEvent(new Event('change',{bubbles:true}));return;
    }
    const key=Object.keys(b.dataset)[0],i=Number(b.dataset[key]);
    if(key==='view')tab=i;
    else if(key==='idea')idea=i;
    else if(key==='profile')profile=i;
    else if(key==='basis')basis=i;
    else return;
    render();
    page.querySelector(`[data-${key}="${i}"]`).focus();
  });
  new MutationObserver(()=>{
    if(page.classList.contains('active')){if(data)render();else load()}
    else tab=0;
  }).observe(page,{attributes:true,attributeFilter:['class']});
  if(page.classList.contains('active'))load();
})();

// Midnight in Moscow, immediately after 31 December.
(() => {
  const end = Date.parse('2027-01-01T00:00:00+03:00');
  const key = 'strategy-2027-dismissed';
  const hero = document.querySelector('#funds');
  if (!hero || Date.now() >= end) return;
  try { if (localStorage.getItem(key)) return; } catch {}
  const promo = document.createElement('aside');
  promo.className = 's27promo';
  promo.innerHTML = `<a href="#smart-strategy"><span>Новое в умных продажах</span>
    <b>Стратегия 2027</b><small>Ставка, рубль и идеи для портфеля</small>
    <strong>Открыть обзор →</strong><img src="assets/strategy-case.webp" alt=""></a>
    <button type="button" aria-label="Скрыть баннер стратегии">×</button>`;
  hero.append(promo);
  let timer;
  function remove(){
    promo.remove();
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',schedule);
  }
  function schedule(){
    clearTimeout(timer);
    const left=end-Date.now();
    if(left<=0)return remove();
    timer=setTimeout(schedule,Math.min(left,2147483647));
  }
  promo.querySelector('button').onclick=()=>{
    try { localStorage.setItem(key,'1'); } catch {}
    remove();
  };
  promo.querySelector('a').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    window.showProductPage('smart-strategy');
  };
  document.addEventListener('visibilitychange',schedule);
  schedule();
})();

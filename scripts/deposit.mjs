import {projectDeposit} from './deposit-model.mjs?v=20261208';
import {depositTariff} from './deposit-rates.mjs?v=20261208';
import {subscribeDepositTariffs} from './deposit-tariff-store.mjs?v=20261208';
const nav=document.querySelector('.product-nav'),tab=document.createElement('button');
tab.type='button';tab.className='product-tab';tab.dataset.page='deposit';tab.textContent='Вклад';
function placeTab(){const pds=nav.querySelector('[data-page="pds"]');if(pds)pds.after(tab);else nav.querySelector('.smart-sales-nav')?.before(tab);}
placeTab();if(!tab.isConnected)nav.append(tab);
// PDS is a separate module; preserve ordering even if it finishes loading later.
new MutationObserver(()=>{const pds=nav.querySelector('[data-page="pds"]');if(pds&&pds.nextElementSibling!==tab)pds.after(tab);}).observe(nav,{childList:true});
const page=document.createElement('section');page.id='depositPage';page.className='product-page deposit-page';page.setAttribute('aria-labelledby','depositTitle');
const footer=document.querySelector('.product-pages-note');if(footer)footer.before(page);else document.querySelector('main').append(page);
page.innerHTML=`<div class="page-scenery deposit-scenery" aria-hidden="true"><img src="assets/funds-calm-city-20261014.webp" alt=""></div>
<div class="deposit-heading"><h1 id="depositTitle">Вклад · калькулятор доходности</h1><p>Рассчитайте доход, капитализацию и пополнения.</p></div>
<div class="deposit-layout"><form id="depositForm" class="deposit-panel" aria-labelledby="depositParameters"><h2 id="depositParameters">Параметры вклада</h2>
<label>Сумма вклада, ₽<input id="depositAmount" inputmode="decimal" value="1 000 000" autocomplete="off"></label>
<div class="deposit-term-fields"><label>Срок<input id="depositTerm" type="number" min="1" max="360" step="1" value="12" required></label><label>Период<select id="depositUnit"><option value="months">Месяцы</option><option value="days">Дни</option></select></label></div>
<div class="deposit-quick" role="group" aria-label="Быстрый срок вклада">${[1,3,6,12].map(n=>`<button type="button" data-deposit-months="${n}" aria-pressed="${n===12}">${n} мес.</button>`).join('')}</div>
<label>Ставка, % годовых<input id="depositAnnualRate" type="number" min="0" max="100" step="0.01" value="" required aria-describedby="depositRateNote"><small id="depositRateNote" role="status">Загружаем таблицу ставок…</small></label>
<label class="deposit-toggle"><input id="depositCapitalization" type="checkbox" role="switch" checked>Капитализация</label>
<label id="depositCapRow">Периодичность капитализации<select id="depositCap"><option value="monthly">Ежемесячно</option><option value="daily">Ежедневно</option></select></label>
<label class="deposit-toggle"><input id="depositTopupEnabled" type="checkbox" role="switch">Пополнение вклада</label>
<div id="depositTopupRow" hidden><label>Ежемесячное пополнение, ₽<input id="depositTopup" inputmode="decimal" value="10 000"></label><small>В начале каждого следующего месяца, со второго. В дату окончания пополнение не добавляется.</small></div>
<details class="deposit-extra"><summary>Даты и дополнительные параметры</summary><label class="deposit-toggle"><input id="depositCalendar" type="checkbox">Считать по календарным датам</label><label id="depositStartRow" hidden>Дата начала<input id="depositStartDate" type="date" min="1900-01-01" max="2090-12-31"></label><p>Без календарных дат: месяц = 1/12 года, день = 1/365. При включённых датах учитываются реальные дни и високосные годы.</p></details>
<button class="deposit-submit" type="submit">Рассчитать</button><p id="depositError" role="alert" hidden></p><small>Пересчёт автоматически при изменении параметров.</small></form>
<section class="deposit-panel deposit-output" aria-labelledby="depositResultTitle"><h2 id="depositResultTitle">Результат за 12 месяцев</h2><div class="deposit-live" aria-live="polite" aria-atomic="true"><span>Ожидаемый доход до налога</span><strong id="depositProfit">—</strong><p id="depositReturn">—</p><dl class="deposit-totals"><div><dt>Ваши средства</dt><dd id="depositInvested">—</dd></div><div><dt>Итоговая сумма</dt><dd id="depositTotal">—</dd></div></dl><div class="deposit-bar" aria-hidden="true"><i id="depositPrincipalBar"></i><i id="depositIncomeBar"></i></div><div class="deposit-legend"><span id="depositPrincipalLabel">Взносы —</span><span id="depositIncomeLabel">Проценты —</span></div><p id="depositEnd" hidden></p></div>
<p class="deposit-note">Доход до налога. Налог рассчитывается отдельно.</p>
<section class="deposit-panel deposit-calendar" aria-labelledby="depositScheduleTitle"><h2 id="depositScheduleTitle">Календарь начислений</h2><p id="depositScheduleNote"></p><div class="deposit-table-scroll" tabindex="0" role="region" aria-label="Все периоды начисления"><table><thead><tr><th id="depositPeriodHeading" scope="col">Месяц</th><th scope="col">Пополнение</th><th scope="col">Начислено</th><th id="depositBalanceHeading" scope="col">На вкладе</th></tr></thead><tbody id="depositSchedule"></tbody><tfoot id="depositScheduleTotals"></tfoot></table></div></section>
<details class="deposit-extra"><summary>Налог на доход по вкладам</summary><p>Результат показан до НДФЛ. Налог зависит от совокупного процентного дохода по вкладам за налоговый год, необлагаемого лимита и вашей налоговой базы. Ключевая ставка и лимит будущих лет заранее не фиксируются. Уточните фактический налог по уведомлению ФНС.</p><a href="https://www.nalog.gov.ru/" target="_blank" rel="noopener noreferrer">Информация ФНС ↗</a></details>
<details class="deposit-extra"><summary>Как считается доход</summary><p>Начисление по фиксированной ставке, без изменения тарифа и досрочного расторжения. При капитализации проценты добавляются к сумме вклада; без неё выплачиваются каждый расчётный период и не реинвестируются. Итоговая сумма включает все взносы и проценты, в том числе выплаченные отдельно.</p><p id="depositMethod"></p><p>Это сценарный расчёт. Реальные условия, округление, календарь и дата выплаты определяются договором банка. В модели промежуточные значения не округляются до итогового отображения.</p></details>
</section></div>`;
// Arrange the same controls into the approved compact workspace.
const form=page.querySelector('#depositForm'),output=page.querySelector('.deposit-output'),layout=page.querySelector('.deposit-layout');
layout.classList.add('deposit-compact');
form.querySelector('h2').textContent='Параметры';
const amountLabel=form.querySelector('#depositAmount').closest('label'),termFields=form.querySelector('.deposit-term-fields'),rateLabel=form.querySelector('#depositAnnualRate').closest('label'),capRow=form.querySelector('#depositCapRow');
const grid=document.createElement('div');grid.className='deposit-main-grid';form.querySelector('h2').after(grid);grid.append(amountLabel,termFields,rateLabel,capRow);amountLabel.classList.add('deposit-amount-field');rateLabel.classList.add('deposit-rate-field');capRow.firstChild.textContent='Капитализация';
const rateNote=rateLabel.querySelector('small');rateNote.className='deposit-scenario-note';rateNote.textContent='Загружаем таблицу ставок…';
const controls=document.createElement('div');controls.className='deposit-compact-controls';grid.after(controls);controls.append(form.querySelector('#depositCapitalization').closest('label'),form.querySelector('#depositTopupEnabled').closest('label'),form.querySelector('.deposit-quick'));
controls.after(form.querySelector('#depositTopupRow'));
const formFooter=document.createElement('div');formFooter.className='deposit-form-footer';form.querySelector('#depositTopupRow').after(formFooter);formFooter.append(form.querySelector('.deposit-extra'));controls.append(form.querySelector('.deposit-submit'));
formFooter.after(rateNote);
const calendarPanel=output.querySelector('.deposit-calendar');layout.after(calendarPanel);
const lower=document.createElement('div');lower.className='deposit-detail-tabs';calendarPanel.after(lower);lower.append(...output.querySelectorAll('.deposit-extra'));
const q=id=>page.querySelector('#deposit'+id),money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽',num=v=>{const value=String(v).replace(/[\s\u00a0]/g,'').replace(',','.');return value===''?NaN:Number(value);};
const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());q('StartDate').value=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
let tariffConfig=null,manualRate=false,tariffLoading=true,tariffKey=null;
function applyTariff(){
 const key=q('Unit').value+':'+q('Term').value+':'+q('TopupEnabled').checked;if(tariffKey!==null&&key!==tariffKey)manualRate=false;tariffKey=key;
 const match=depositTariff(tariffConfig,{term:num(q('Term').value),unit:q('Unit').value,replenishable:q('TopupEnabled').checked});
 const date=tariffConfig?.receivedAt?.split('-').reverse().join('.');
 const origin=date?'Таблица ставок · '+date+'. ':'';
 if(manualRate){rateNote.textContent='Ставка введена вручную.'+(match.rate!==null?' По таблице — '+match.rate.toLocaleString('ru-RU')+'% годовых.':'');return;}
 if(match.rate!==null){q('AnnualRate').value=match.rate;rateNote.textContent=origin+'Ставка подставлена по сроку и пополнению. Можно изменить вручную.';return;}
 q('AnnualRate').value='';
 const messages={missing:tariffLoading?'Загружаем таблицу ставок…':'Таблицу ставок загрузить не удалось. Укажите ставку вручную.',days:'Для срока в днях ставка в таблице не указана. Укажите её вручную.',term:'В таблице есть сроки от 1 до 24 месяцев. Для другого срока укажите ставку вручную.',unavailable:'Для пополняемого вклада на 1 месяц ставка не указана. Выберите другой срок или задайте ставку вручную для своего сценария.'};
 rateNote.textContent=messages[match.reason];
}
function render(){
 applyTariff();
 q('CapRow').hidden=!q('Capitalization').checked;q('TopupRow').hidden=!q('TopupEnabled').checked;q('StartRow').hidden=!q('Calendar').checked;q('Term').max=q('Unit').value==='days'?'10950':'360';
 for(const b of page.querySelectorAll('[data-deposit-months]'))b.setAttribute('aria-pressed',String(q('Unit').value==='months'&&q('Term').value===b.dataset.depositMonths));
 try{
 const calendar=q('Calendar').checked,startDate=q('StartDate').value;if(calendar&&(startDate<'1900-01-01'||startDate>'2090-12-31'))throw Error('Дата начала — с 1900 по 2090 год');
 const result=projectDeposit({amount:num(q('Amount').value),term:num(q('Term').value),unit:q('Unit').value,rate:num(q('AnnualRate').value),cap:q('Capitalization').checked?q('Cap').value:'none',topup:q('TopupEnabled').checked?num(q('Topup').value):0,calendar,startDate});
 q('Error').hidden=true;q('Profit').textContent=money(result.interest);q('Total').textContent=money(result.total);q('Invested').textContent=money(result.invested);q('Return').textContent='≈ '+result.returnPercent.toLocaleString('ru-RU',{maximumFractionDigits:2})+'% к сумме взносов за весь срок';q('ResultTitle').textContent='Результат за '+q('Term').value+(q('Unit').value==='months'?' мес.':' дн.');
 const principal=result.total?result.invested/result.total*100:0;const principalPercent=Math.round(principal),incomePercent=result.total?100-principalPercent:0;q('PrincipalLabel').textContent='Взносы — '+principalPercent+'% ('+money(result.invested)+')';q('IncomeLabel').textContent='Проценты — '+incomePercent+'% ('+money(result.interest)+')';q('PrincipalBar').style.width=principal+'%';q('IncomeBar').style.width=(100-principal)+'%';q('End').hidden=!result.endDate;q('End').textContent=result.endDate?'Дата окончания: '+result.endDate.split('-').reverse().join('.'):'';
 q('BalanceHeading').textContent=result.cap==='none'?'Всего с выплатами':'На вкладе';q('ScheduleNote').textContent=result.cap==='none'?'Проценты выплачиваются отдельно, без реинвестирования.':'Капитализация: проценты остаются на вкладе.';
 q('PeriodHeading').textContent=calendar?'Дата':q('Unit').value==='months'?'Месяц':'Период';
 q('Schedule').innerHTML=result.rows.map(row=>`<tr><th scope="row">${row.date?row.date.split('-').reverse().join('.'):row.period}</th><td>${row.contribution?money(row.contribution):'—'}</td><td>${money(row.interest)}</td><td>${money(row.total)}</td></tr>`).join('');
 q('ScheduleTotals').innerHTML=`<tr><th scope="row">Итого</th><td>${result.invested>num(q('Amount').value)?money(result.invested-num(q('Amount').value)):'—'}</td><td>${money(result.interest)}</td><td>${money(result.total)}</td></tr>`;
 q('Method').textContent=calendar?'Календарный расчёт по реальным дням. Год — 365 или 366 дней. Капитализация и пополнения по месячным датам, привязанным к дню начала; последний неполный период учитывается отдельно.':'Условный месяц = 1/12 года; день = 1/365. Начисление каждый расчётный месяц, с учётом неполного периода; при ежедневной капитализации ставка делится на 365.';
 }catch(error){q('Error').hidden=!manualRate&&q('AnnualRate').value==='';q('Error').textContent=error.message;for(const id of ['Profit','Total','Invested','Return'])q(id).textContent='—';q('Schedule').replaceChildren();q('ScheduleTotals').replaceChildren();q('PrincipalBar').style.width='0%';q('IncomeBar').style.width='0%';q('PrincipalLabel').textContent='Взносы — нет расчёта';q('IncomeLabel').textContent='Проценты — нет расчёта';q('End').hidden=true;}
}
function formatMoneyInput(event){
 const input=event.currentTarget,raw=input.value,plain=raw.replace(/[\s\u00a0]/g,'');
 const match=/^(-?)(\d*)([.,]\d*)?$/.exec(plain);if(!match)return;
 const positions=[input.selectionStart,input.selectionEnd].map(position=>raw.slice(0,position??raw.length).replace(/[\s\u00a0]/g,'').length);
 const formatted=match[1]+match[2].replace(/\B(?=(\d{3})+(?!\d))/g,' ')+(match[3]||'');
 if(formatted===raw)return;input.value=formatted;
 const caret=logical=>{if(!logical)return 0;let count=0;for(let i=0;i<formatted.length;i++){if(formatted[i]!==' ')count++;if(count===logical)return i+1;}return formatted.length;};
 input.setSelectionRange(...positions.map(caret));
}
for(const id of ['Amount','Topup'])q(id).addEventListener('input',formatMoneyInput);
function onParameterChange(event){if(event.target===q('AnnualRate'))manualRate=true;render();}
page.addEventListener('input',onParameterChange);page.addEventListener('change',onParameterChange);q('Form').addEventListener('submit',e=>{e.preventDefault();render();});page.querySelectorAll('[data-deposit-months]').forEach(b=>b.onclick=()=>{q('Term').value=b.dataset.depositMonths;q('Unit').value='months';render();});
tab.onclick=()=>window.showProductPage('deposit');window.addEventListener('hashchange',()=>{if(location.hash==='#deposit')window.showProductPage('deposit');});render();subscribeDepositTariffs(state=>{tariffConfig=state.config;tariffLoading=state.loading;render();});if(location.hash==='#deposit')window.showProductPage('deposit');

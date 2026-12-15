import {depositTariff} from './deposit-rates.mjs?v=20261215';
import {subscribeDepositTariffs} from './deposit-tariff-store.mjs?v=20261208';
const entries=new Map();let config=null,loading=true,refreshing=false;
for(const id of ['depositRate','taccDepositRate','loanDepositRate','spkDepositRate']){
 const field=document.getElementById(id);if(!field)continue;
 const note=field.closest('label').querySelector('small')||document.createElement('small');
 note.id=id+'TariffNote';note.className='rate-source';note.setAttribute('role','status');field.after(note);
 field.setAttribute('aria-describedby',note.id);
 const entry={field,note,key:null,manual:false};entries.set(id,entry);
 field.addEventListener('input',()=>{if(!refreshing)entry.manual=true;},{capture:true});
}
window.depositBankRates={
 apply(id,term,unit='months'){
  const entry=entries.get(id);if(!entry)return;
  const key=unit+':'+term;if(entry.key!==null&&key!==entry.key)entry.manual=false;entry.key=key;
  const match=depositTariff(config,{term,unit});
  if(entry.manual){entry.note.textContent='Ставка введена вручную.';return;}
  if(match.rate!==null){entry.field.value=match.rate;entry.note.textContent='По таблице · '+config.receivedAt.split('-').reverse().join('.')+' · без пополнения'+(match.monthlyPayout?', проценты ежемесячно':'')+'. Можно изменить.';return;}
  // Preserve the existing editable scenario outside confirmed tariff terms.
  // Never label that scenario as a bank offer or convert days into tariff months.
  const reason=loading?'Таблица ставок загружается.':unit==='days'?'Для срока в днях тарифа нет.':config?'В таблице есть сроки от 1 до 24 месяцев.':'Таблица ставок недоступна.';
  entry.note.textContent=reason+' Указана сценарная ставка, её можно изменить.';
 }
};
subscribeDepositTariffs(state=>{
 config=state.config;loading=state.loading;
 refreshing=true;
 try{for(const {field} of entries.values())field.dispatchEvent(new Event('input',{bubbles:true}));}
 finally{refreshing=false;}
});

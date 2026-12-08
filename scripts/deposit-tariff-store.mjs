import {validDepositRates} from './deposit-rates.mjs?v=20261208';
let config=null,loading=true,revision=0;
const listeners=new Set();
const publish=()=>{for(const listener of listeners)listener({config,loading});};
function accept(next){config=next;loading=false;publish();}
export function subscribeDepositTariffs(listener){listeners.add(listener);listener({config,loading});return()=>listeners.delete(listener);}
window.pageDataRefresh?.register({pages:['deposit','funds','taccount','spk','investloan'],file:'deposit-rates.json',current:()=>config,validate:validDepositRates,apply:next=>{revision++;accept(next);}});
const initialRevision=revision;
fetch('./deposit-rates.json?v=20261208',{cache:'no-store',signal:AbortSignal.timeout(8000)})
 .then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();})
 .then(next=>{if(!validDepositRates(next))throw Error('Invalid deposit tariff');if(revision===initialRevision)accept(next);})
 .catch(error=>{if(revision===initialRevision){loading=false;publish();}console.warn('Таблица ставок вклада недоступна:',error);});

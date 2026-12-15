// A tariff rate is nominal. Compounding stays in projectDeposit, never in the lookup.
export function validDepositRates(config){
 if(config?.version!==1||config.currency!=='RUB'||config.basis!=='nominal-annual-percent'||!/^\d{4}-\d{2}-\d{2}$/.test(config.receivedAt)||!Array.isArray(config.rows)||!config.rows.length)return false;
 let next=1;
 for(const row of config.rows){
  if(!Number.isInteger(row.fromMonths)||!Number.isInteger(row.toMonths)||row.fromMonths!==next||row.toMonths<row.fromMonths||row.toMonths>24)return false;
  if(![row.nonReplenishable,row.replenishable].every(value=>value===null||(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100)))return false;
  next=row.toMonths+1;
 }
 return next===25;
}
export function depositTariff(config,{term,unit='months',replenishable=false}){
 if(!validDepositRates(config))return {rate:null,reason:'missing'};
 // A day count is not converted into an invented bank tariff month.
 if(unit!=='months')return {rate:null,reason:'days'};
 if(!Number.isInteger(term)||term<1||term>24)return {rate:null,reason:'term'};
 const row=config.rows.find(row=>term>=row.fromMonths&&term<=row.toMonths);
 const rate=row[replenishable?'replenishable':'nonReplenishable'];
 return {rate,reason:rate===null?'unavailable':null,monthlyPayout:!replenishable&&term>=config.monthlyPayoutNonReplenishableFromMonths};
}

// Standalone deposit scenario. Rates are entered by the employee, not bank offers.
const dayMs=86400000;
export function addDepositMonths(date,months){const day=date.getUTCDate(),d=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+months,1));d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d;}
function parseDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))throw RangeError('Укажите дату начала');const d=new Date(value+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==value)throw RangeError('Проверьте дату начала');return d;}
export function projectDeposit(input){
  const amount=Number(input.amount),term=Number(input.term),rate=Number(input.rate),topup=Number(input.topup??0),unit=input.unit==='days'?'days':'months',cap=input.cap||'none';
  if(!Number.isFinite(amount)||amount<0||amount>1e12)throw RangeError('Сумма — от 0 до 1 трлн ₽');
  if(!Number.isInteger(term)||term<1||term>(unit==='days'?10950:360))throw RangeError('Срок — от 1 дня до 30 лет');
  if(!Number.isFinite(rate)||rate<0||rate>100)throw RangeError('Ставка — от 0 до 100%');
  if(!Number.isFinite(topup)||topup<0||topup>1e9)throw RangeError('Пополнение — от 0 до 1 млрд ₽');
  if(!['none','monthly','daily'].includes(cap))throw RangeError('Проверьте капитализацию');
  const start=input.calendar?parseDate(input.startDate):null;
  const end=start?(unit==='months'?addDepositMonths(start,term):new Date(+start+term*dayMs)):null;
  const duration=start?(end-start)/dayMs:unit==='months'?term*365/12:term;
  let balance=amount,invested=amount,interest=0,paid=0,elapsed=0,index=0;
  const rows=[];
  while(elapsed<duration-1e-8){
    const begin=start?new Date(+start+elapsed*dayMs):null;
    const next=start?new Date(Math.min(+addDepositMonths(start,index+1),+end)):null;
    const span=start?(next-begin)/dayMs:Math.min(365/12,duration-elapsed);
    if(span<=0)throw RangeError('Не удалось определить период');
    const contribution=index>0?topup:0;balance+=contribution;invested+=contribution;
    let earned=0;
    if(start){
      for(let d=0;d<span;d++){
        const date=new Date(+begin+d*dayMs),year=date.getUTCFullYear(),denominator=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/dayMs;
        const daily=balance*rate/100/denominator;earned+=daily;if(cap==='daily')balance+=daily;
      }
    }else earned=cap==='daily'?balance*(Math.pow(1+rate/100/365,span)-1):balance*rate/100*span/365;
    if(cap==='none')paid+=earned;else if(cap!=='daily'||!start)balance+=earned;
    interest+=earned;elapsed+=span;index++;
    rows.push({period:index,date:next?.toISOString().slice(0,10)||null,contribution,interest:earned,balance,paid,total:balance+paid,invested});
  }
  return {invested,interest,balance,paid,total:balance+paid,rows,days:duration,startDate:start?.toISOString().slice(0,10)||null,endDate:end?.toISOString().slice(0,10)||null,returnPercent:invested?interest/invested*100:0,cap};
}

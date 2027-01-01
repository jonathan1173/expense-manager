import type {SQLiteDatabase} from 'expo-sqlite';
import {Movement,localDate} from './database';
import {rangeFor,shiftDate} from './periods';

export type BudgetPeriod='week'|'month';
export type Budget={period:BudgetPeriod;start:string;end:string;amount:number;limits:Record<number,number>};
export const periodNames={week:'Semana',month:'Mes'} as const;
export function budgetRange(date:string,period:BudgetPeriod):[string,string] {
  return rangeFor(date,periodNames[period],['','']);
}
export function parseBudgetAmount(text:string):number {
  const normalized=text.trim().replace(',','.');
  if(!normalized) return 0;
  if(!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return NaN;
  const [whole,fraction='']=normalized.split('.');
  const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(amount)?amount:NaN;
}
export const budgetInput=(amount:number)=>String(amount/100);
export function spentByCategory(movements:Movement[],start:string,end:string) {
  const spent:Record<number,number>={};
  for(const m of movements) {
    const date=m.occurred.slice(0,10);
    if(m.kind==='expense' && m.category_id!==null && date>=start && date<=end)
      spent[m.category_id]=(spent[m.category_id]??0)+m.default_amount;
  }
  return spent;
}
export function historicalAverage(movements:Movement[],category:number,start:string,period:BudgetPeriod):number|null {
  const unit=periodNames[period], first=shiftDate(start,unit,-4);
  const history=movements.filter(m=>m.kind==='expense'&&m.category_id===category&&m.occurred.slice(0,10)>=first&&m.occurred.slice(0,10)<start);
  return history.length?Math.round(history.reduce((n,m)=>n+m.default_amount,0)/4):null;
}
export async function readBudget(db:SQLiteDatabase,period:BudgetPeriod,date=localDate()):Promise<Budget|null> {
  const [start,end]=budgetRange(date,period);
  const row=await db.getFirstAsync<{amount:number}>('SELECT amount FROM budgets WHERE period=? AND start=?',period,start);
  if(!row) return null;
  const limits=await db.getAllAsync<{category_id:number;amount:number}>('SELECT category_id,amount FROM budget_limits WHERE period=? AND start=?',period,start);
  return {period,start,end,amount:row.amount,limits:Object.fromEntries(limits.map(l=>[l.category_id,l.amount]))};
}
export async function readBudgetPeriod(db:SQLiteDatabase):Promise<BudgetPeriod> {
  const row=await db.getFirstAsync<{value:string}>("SELECT value FROM settings WHERE key='budget_period'");
  return row?.value==='month'?'month':'week';
}
export async function saveBudget(db:SQLiteDatabase,period:BudgetPeriod,date:string,amount:number,limits:Record<number,number>) {
  if(!Number.isSafeInteger(amount)||amount<0||Object.values(limits).some(n=>!Number.isSafeInteger(n)||n<0))
    throw new Error('Los montos deben ser válidos y no negativos.');
  const [start]=budgetRange(date,period);
  await db.withTransactionAsync(async()=>{
    await db.runAsync('INSERT INTO budgets(period,start,amount) VALUES (?,?,?) ON CONFLICT(period,start) DO UPDATE SET amount=excluded.amount',period,start,amount);
    await db.runAsync('DELETE FROM budget_limits WHERE period=? AND start=?',period,start);
    for(const [id,value] of Object.entries(limits)) {
      if(value>0) await db.runAsync('INSERT INTO budget_limits(period,start,category_id,amount) VALUES (?,?,?,?)',period,start,Number(id),value);
    }
    await db.runAsync("INSERT OR REPLACE INTO settings(key,value) VALUES ('budget_period',?)",period);
  });
}

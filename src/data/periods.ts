import {localDate} from './database';
export type Period = 'Día' | 'Semana' | 'Mes' | 'Año' | 'Período';
export const periods: Period[] = ['Día','Semana','Mes','Año','Período'];
export function parseDate(s: string) { return new Date(s+'T12:00:00'); }
export function validDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseDate(s).getTime()) && localDate(parseDate(s)) === s;
}
export function rangeFor(date: string, period: Period, custom: [string,string]): [string,string] {
  const d = parseDate(date), y=d.getFullYear(), m=d.getMonth();
  if (period === 'Período') return custom;
  if (period === 'Día') return [date,date];
  if (period === 'Semana') {
    const start = new Date(y,m,d.getDate() - (d.getDay()+6)%7,12);
    const end = new Date(start); end.setDate(start.getDate()+6);
    return [localDate(start),localDate(end)];
  }
  if (period === 'Mes') return [localDate(new Date(y,m,1,12)),localDate(new Date(y,m+1,0,12))];
  return [`${y}-01-01`,`${y}-12-31`];
}
export function shiftDate(date: string, period: Period, direction: number) {
  const d=parseDate(date);
  if (period === 'Mes' || period === 'Año') {
    const target=new Date(d.getFullYear(),d.getMonth()+direction*(period==='Año'?12:1),1,12);
    target.setDate(Math.min(d.getDate(),new Date(target.getFullYear(),target.getMonth()+1,0).getDate()));
    return localDate(target);
  }
  d.setDate(d.getDate()+direction*(period==='Semana'?7:1));
  return localDate(d);
}
export function periodLabel(date: string, period: Period, custom: [string,string]) {
  const d=parseDate(date);
  const fmt=(s:string, opts:Intl.DateTimeFormatOptions)=>parseDate(s).toLocaleDateString('es-NI',opts);
  if (period==='Día') return (date===localDate()?'Hoy, ':'')+fmt(date,{day:'numeric',month:'long',weekday:'short'}).replace(/\.$/,'');
  if (period==='Mes') return d.toLocaleDateString('es-NI',{month:'long',year:'numeric'});
  if (period==='Año') return String(d.getFullYear());
  const [a,b]=rangeFor(date,period,custom);
  return fmt(a,{day:'numeric',month:'short'})+' – '+fmt(b,{day:'numeric',month:'short',year:'numeric'});
}

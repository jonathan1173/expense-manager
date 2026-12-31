import * as XLSX from 'xlsx';
import type {SQLiteDatabase} from 'expo-sqlite';
import {Account,Category,Currency,Movement,readData} from './database';

const rows=(book:XLSX.WorkBook,name:string):Record<string,unknown>[]=>{
  const sheet=book.Sheets[name];
  if(!sheet) return [];
  const preview=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',range:0,blankrows:true});
  const header=preview.findIndex(row=>row.some(cell=>typeof cell==='string'&&
    ['date and time','date','fecha','name','nombre'].includes(cell.trim().toLowerCase())));
  return XLSX.utils.sheet_to_json(sheet,{defval:'',range:header<0?0:header});
};
const value=(row:Record<string,unknown>,...keys:string[])=>{
  const normalized=Object.fromEntries(Object.entries(row).map(([k,v])=>[k.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''),v]));
  for(const key of keys) if(normalized[key]!==undefined && normalized[key]!=='') return normalized[key];
  return '';
};
const str=(v:unknown)=>String(v??'').trim();
const amount=(v:unknown)=>{
  const n=Number(str(v).replace(',','.'));
  if(!str(v)||!Number.isFinite(n)) throw new Error('Importe inválido en el archivo.');
  return Math.round(n*100);
};
const currency=(v:unknown):Currency=>{
  const c=str(v).toUpperCase();
  if(!c||c==='NIO'||c==='C$') return 'NIO';
  if(c==='USD'||c==='US$'||c==='$') return 'USD';
  throw new Error('Moneda no reconocida: '+c);
};
function dateText(v:unknown) {
  if(typeof v==='number') {
    const d=XLSX.SSF.parse_date_code(v);
    if(!d) throw new Error('Fecha inválida.');
    return [d.y,String(d.m).padStart(2,'0'),String(d.d).padStart(2,'0')].join('-')+'T'+
      [d.H,d.M,d.S].map(n=>String(n).padStart(2,'0')).join(':');
  }
  const s=str(v).replace('T',' ');
  if(!/^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2}(?::\d{2})?)?$/.test(s) || Number.isNaN(Date.parse(s.replace(' ','T'))))
    throw new Error('Fecha inválida. Usa AAAA-MM-DD.');
  return s.slice(0,10)+'T'+(s.length===10?'00:00:00':s.slice(11,16)+(s.length>=19?s.slice(16,19):':00'));
}
function excelDate(s:string) {
  const [y,m,d,h=0,min=0,sec=0]=s.match(/\d+/g)!.map(Number);
  return (Date.UTC(y,m-1,d,h,min,sec)-Date.UTC(1899,11,30))/86400000;
}
export async function exportWorkbook(db:SQLiteDatabase) {
  const {accounts,categories,movements}=await readData(db);
  const book=XLSX.utils.book_new();
  const acc=(id:number|null)=>accounts.find(a=>a.id===id);
  const cat=(id:number|null)=>categories.find(c=>c.id===id)?.name??'';
  const years=movements.map(m=>Number(m.occurred.slice(0,4))).filter(Number.isFinite);
  const first=years.length?Math.min(...years):new Date().getFullYear();
  const last=years.length?Math.max(...years):first;
  const period=`January 1, ${first} – December 31, ${last}`;
  const add=(name:string,data:(string|number)[][],headers:string[])=>{
    const sheet=XLSX.utils.aoa_to_sheet([[ `${name.toLowerCase()} list for the period ${period}` ],headers,...data]);
    sheet['!merges']=[{s:{r:0,c:0},e:{r:0,c:headers.length-1}}];
    sheet['!cols']=headers.map(h=>({wch:Math.max(14,h.length+2)}));
    for(let row=2;row<data.length+2;row++) {
      const date=sheet[XLSX.utils.encode_cell({r:row,c:0})]; if(date) date.z='m/d/yy';
    }
    XLSX.utils.book_append_sheet(book,sheet,name);
  };
  for(const [kind,sheet] of [['expense','Expenses'],['income','Income']] as const) {
    add(sheet,movements.filter(m=>m.kind===kind).map(m=>{
      const a=acc(m.account_id);
      const separate=m.transaction_currency!==a?.currency||m.transaction_amount!==m.account_amount;
      return [excelDate(m.occurred),cat(m.category_id),a?.name??'',m.default_amount/100,'NIO',
        m.account_amount/100,a?.currency??'NIO',separate?m.transaction_amount/100:'',separate?m.transaction_currency:'',m.tags,m.comment];
    }),['Date and time','Category','Account','Amount in default currency','Default currency','Amount in account currency',
      'Account currency','Transaction amount in transaction currency','Transaction currency','Tags','Comment']);
  }
  add('Transfers',movements.filter(m=>m.kind==='transfer').map(m=>{
    const from=acc(m.account_id),to=acc(m.incoming_id), separate=from?.currency!==to?.currency;
    return [excelDate(m.occurred),from?.name??'',to?.name??'',m.account_amount/100,from?.currency??'NIO',
      separate?(m.incoming_amount??0)/100:'',separate?to?.currency??'':'',m.comment];
  }),['Date and time','Outgoing','Incoming','Amount in outgoing currency','Outgoing currency',
    'Amount in incoming currency','Incoming currency','Comment']);
  return XLSX.write(book,{type:'base64',bookType:'xlsx'}) as string;
}
export async function importWorkbook(db:SQLiteDatabase,base64:string) {
  const book=XLSX.read(base64,{type:'base64'});
  if(!['Expenses','Income','Transfers','Accounts'].some(n=>book.Sheets[n])) throw new Error('El archivo no contiene hojas compatibles.');
  const data=await readData(db);
  const accounts:Account[]=[...data.accounts], categories:Category[]=[...data.categories];
  const fingerprints=new Map<string,number>();
  for(const m of data.movements) {
    const key=JSON.stringify([m.kind,m.account_id,m.incoming_id,m.category_id,m.occurred,m.account_amount,m.incoming_amount,m.default_amount,m.transaction_amount,m.transaction_currency,m.tags,m.comment]);
    fingerprints.set(key,(fingerprints.get(key)??0)+1);
  }
  let count=0;
  await db.withTransactionAsync(async()=>{
    async function account(name:unknown,cur:Currency,opening=0,color='#67a58e') {
      const n=str(name); if(!n) throw new Error('Falta el nombre de una cuenta.');
      const existing=accounts.find(a=>a.name.toLowerCase()===n.toLowerCase()&&a.currency===cur);
      if(existing) return existing;
      const r=await db.runAsync('INSERT INTO accounts(name,currency,opening,color) VALUES (?,?,?,?)',n,cur,opening,color);
      const a={id:r.lastInsertRowId,name:n,currency:cur,opening,color};accounts.push(a);return a;
    }
    for(const r of rows(book,'Accounts')) {
      const opening=value(r,'opening','balance','saldo');
      const name=value(r,'name','account','nombre'), cur=currency(value(r,'currency','moneda'));
      const initial=opening===''?0:amount(opening);
      const existing=accounts.find(a=>a.name.toLowerCase()===str(name).toLowerCase()&&a.currency===cur);
      if(existing && existing.opening===0 && !data.movements.some(m=>m.account_id===existing.id||m.incoming_id===existing.id)) {
        await db.runAsync('UPDATE accounts SET opening=? WHERE id=?',initial,existing.id);
        existing.opening=initial;
      }
      await account(name,cur,initial,str(value(r,'color'))||'#67a58e');
    }
    for(const [sheet,kind] of [['Expenses','expense'],['Income','income'],['Transfers','transfer']] as const) {
      for(const r of rows(book,sheet)) {
        const namedAccount=value(r,kind==='transfer'?'fromaccount':'account','outgoing','accountname','cuenta','from');
        const preferred=accounts.find(a=>a.id===data.selectedAccount)??accounts[0];
        const namedExisting=accounts.find(a=>a.name.toLowerCase()===str(namedAccount).toLowerCase());
        const specifiedCurrency=value(r,'transactioncurrency','currency','outgoingcurrency','accountcurrency','moneda');
        const cur=specifiedCurrency!==''?currency(specifiedCurrency):namedExisting?.currency??preferred?.currency??'NIO';
        const accountCurrency=currency(value(r,'accountcurrency','outgoingcurrency')||cur);
        const fallback=preferred?.currency===accountCurrency?preferred:accounts.find(item=>item.currency===accountCurrency);
        const a=str(namedAccount)?await account(namedAccount,accountCurrency):
          fallback??await account('Cuenta '+accountCurrency,accountCurrency);
        let incoming:Account|null=null;
        if(kind==='transfer') {
          const destination=value(r,'toaccount','incoming','to','destino');
          const destinationCurrency=value(r,'incomingcurrency','tocurrency');
          const existingDestination=accounts.find(item=>item.name.toLowerCase()===str(destination).toLowerCase());
          incoming=str(destination)?await account(destination,currency(destinationCurrency||existingDestination?.currency||accountCurrency)):
            accounts.find(item=>item.id!==a.id && (!destinationCurrency||item.currency===currency(destinationCurrency)))??null;
          if(!incoming) throw new Error('La transferencia necesita otra cuenta de destino.');
        }
        if(incoming?.id===a.id) throw new Error('Una transferencia requiere dos cuentas distintas.');
        let category:Category|null=null;
        if(kind!=='transfer') {
          const name=str(value(r,'category','categoria')); if(!name) throw new Error('Falta una categoría.');
          category=categories.find(c=>c.kind===kind&&c.name.toLowerCase()===name.toLowerCase())??null;
          if(!category) {
            const res=await db.runAsync('INSERT INTO categories(name,kind,color,icon) VALUES (?,?,?,?)',name,kind,'#67a58e','●');
            category={id:res.lastInsertRowId,name,kind,color:'#67a58e',icon:'●'};categories.push(category);
          }
        }
        const rawAccount=value(r,'accountamount','amountinaccountcurrency','amountinoutgoingcurrency','amount','monto','importe');
        const accountAmount=amount(rawAccount);
        const rawTransaction=value(r,'transactionamountintransactioncurrency');
        const transaction=rawTransaction!==''?amount(rawTransaction):kind==='transfer'?accountAmount:
          value(r,'amount','monto','importe')!==''?amount(value(r,'amount','monto','importe')):accountAmount;
        const rawReceived=value(r,'incomingamount','amountinincomingcurrency','toamount');
        const received=incoming?(rawReceived!==''?amount(rawReceived):incoming.currency===a.currency?accountAmount:NaN):null;
        const rawDefault=value(r,'defaultamount','amountindefaultcurrency','amountnio');
        const defaultCurrency=value(r,'defaultcurrency');
        if(defaultCurrency!=='' && currency(defaultCurrency)!=='NIO') throw new Error('La moneda predeterminada del archivo debe ser NIO.');
        const defaultAmount=rawDefault!==''?amount(rawDefault):cur==='NIO'?transaction:a.currency==='NIO'?accountAmount:incoming?.currency==='NIO'?received!:NaN;
        if([transaction,accountAmount,defaultAmount,...(received===null?[]:[received])].some(n=>!Number.isSafeInteger(n)||n<=0))
          throw new Error('Faltan importes equivalentes válidos para una operación.');
        const m:Omit<Movement,'id'>={kind,account_id:a.id,incoming_id:incoming?.id??null,category_id:category?.id??null,
          occurred:dateText(value(r,'dateandtime','date','fecha')),account_amount:accountAmount,incoming_amount:received,
          default_amount:defaultAmount,transaction_amount:transaction,transaction_currency:cur,
          tags:str(value(r,'tags','etiquetas')),comment:str(value(r,'comment','comentario','description','descripcion'))};
        const key=JSON.stringify([m.kind,m.account_id,m.incoming_id,m.category_id,m.occurred,m.account_amount,m.incoming_amount,m.default_amount,m.transaction_amount,m.transaction_currency,m.tags,m.comment]);
        const remaining=fingerprints.get(key)??0;
        if(remaining>0) {fingerprints.set(key,remaining-1);continue;}
        await db.runAsync('INSERT INTO movements(kind,account_id,incoming_id,category_id,occurred,account_amount,incoming_amount,default_amount,transaction_amount,transaction_currency,tags,comment) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          m.kind,m.account_id,m.incoming_id,m.category_id,m.occurred,m.account_amount,m.incoming_amount,m.default_amount,m.transaction_amount,m.transaction_currency,m.tags,m.comment);
        count++;
      }
    }
  });
  return count;
}

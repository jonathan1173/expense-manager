const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const ts=require('typescript');
require.extensions['.ts']=(module,file)=>{
  const source=fs.readFileSync(file,'utf8');
  module._compile(ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}),file);
};
const {migrate,saveMovement,saveMovementWithPhotos,saveSettings,readPhotos,readData,balance,cents}=require('../src/data/database.ts');
const {rangeFor,shiftDate,validDate}=require('../src/data/periods.ts');
const {exportWorkbook,importWorkbook}=require('../src/data/ledgerWorkbook.ts');
function adapter() {
  const sqlite=new DatabaseSync(':memory:');
  const db={
    execAsync:async sql=>sqlite.exec(sql),
    runAsync:async (sql,...args)=>{const r=sqlite.prepare(sql).run(...args);return {lastInsertRowId:Number(r.lastInsertRowid),changes:Number(r.changes)};},
    getFirstAsync:async (sql,...args)=>sqlite.prepare(sql).get(...args)??null,
    getAllAsync:async (sql,...args)=>sqlite.prepare(sql).all(...args),
    withTransactionAsync:async fn=>{
      sqlite.exec('BEGIN');
      try {await fn();sqlite.exec('COMMIT');} catch(e){sqlite.exec('ROLLBACK');throw e;}
    },
  };
  return {db,sqlite};
}
test('seed is idempotent and movements update balances in cents',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);await migrate(db);
    let data=await readData(db);
    assert.equal(data.accounts.length,3);
    const expense=data.categories.find(c=>c.kind==='expense');
    const income=data.categories.find(c=>c.kind==='income');
    const base={account_id:1,incoming_id:null,category_id:expense.id,occurred:'2026-12-30T12:00:00',
      account_amount:12550,incoming_amount:null,default_amount:12550,transaction_amount:12550,
      transaction_currency:'NIO',tags:'',comment:''};
    await saveMovement(db,{...base,kind:'expense'});
    await saveMovement(db,{...base,kind:'income',category_id:income.id,account_amount:30000,default_amount:30000,transaction_amount:30000});
    await saveMovement(db,{...base,kind:'transfer',category_id:null,incoming_id:2,incoming_amount:12550});
    data=await readData(db);
    assert.equal(balance(data.accounts[0],data.movements),4900);
    assert.equal(balance(data.accounts[1],data.movements),12550);
    const expenseRow=data.movements.find(m=>m.kind==='expense');
    await saveMovement(db,{...base,kind:'expense',account_amount:10000,default_amount:10000,transaction_amount:10000},expenseRow.id);
    data=await readData(db);
    assert.equal(balance(data.accounts[0],data.movements),7450);
    await db.runAsync('DELETE FROM movements WHERE id=?',expenseRow.id);
    data=await readData(db);
    assert.equal(balance(data.accounts[0],data.movements),17450);
    await assert.rejects(()=>saveMovement(db,{...base,kind:'transfer',category_id:null,incoming_id:1,incoming_amount:12550}));
  } finally {sqlite.close();}
});
test('date boundaries and amounts',()=>{
  assert.equal(validDate('2026-02-30'),false);
  assert.equal(validDate('2028-02-29'),true);
  assert.deepEqual(rangeFor('2026-12-30','Semana',['','']),['2026-12-28','2027-01-03']);
  assert.deepEqual(rangeFor('2028-02-10','Mes',['','']),['2028-02-01','2028-02-29']);
  assert.equal(shiftDate('2026-01-31','Mes',1),'2026-02-28');
  assert.equal(cents('12,50'),1250);
  assert.ok(Number.isNaN(cents('-1')));
});
test('photos are saved and replaced with their movement',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    const data=await readData(db);
    const movement={kind:'expense',account_id:1,incoming_id:null,category_id:data.categories[0].id,
      occurred:'2026-12-30T12:00:00',account_amount:100,default_amount:100,transaction_amount:100,
      incoming_amount:null,transaction_currency:'NIO',tags:'',comment:''};
    await saveMovementWithPhotos(db,movement,['data:image/jpeg;base64,YQ==']);
    const id=(await readData(db)).movements[0].id;
    assert.deepEqual(await readPhotos(db,id),['data:image/jpeg;base64,YQ==']);
    await saveMovementWithPhotos(db,movement,[],id);
    assert.deepEqual(await readPhotos(db,id),[]);
  } finally {sqlite.close();}
});
test('cross-currency transfers and settings persist',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    await db.runAsync('INSERT INTO accounts(name,currency,opening,color) VALUES (?,?,?,?)','Dólares','USD',0,'#123456');
    const initial=await readData(db);
    const usd=initial.accounts.find(a=>a.currency==='USD');
    await saveMovement(db,{kind:'transfer',account_id:1,incoming_id:usd.id,category_id:null,
      occurred:'2026-12-30T12:00:00',account_amount:366000,incoming_amount:10000,default_amount:366000,
      transaction_amount:366000,transaction_currency:'NIO',tags:'',comment:''});
    await saveSettings(db,{profile_name:'Mi cuenta',hide_balance:'1',selected_account:String(usd.id)});
    const data=await readData(db);
    assert.equal(balance(data.accounts[0],data.movements),-366000);
    assert.equal(balance(usd,data.movements),10000);
    assert.equal(data.profileName,'Mi cuenta');
    assert.equal(data.selectedAccount,usd.id);
    assert.equal(data.hideBalance,true);
  } finally {sqlite.close();}
});

test('Excel round trip preserves balances and skips existing movements',async()=>{
  const source=adapter(), target=adapter();
  try {
    await migrate(source.db);await migrate(target.db);
    await source.db.runAsync('UPDATE accounts SET opening=? WHERE id=?',50000,1);
    await target.db.runAsync('UPDATE accounts SET opening=? WHERE id=?',50000,1);
    const data=await readData(source.db);
    await saveMovement(source.db,{kind:'expense',account_id:1,incoming_id:null,category_id:data.categories[0].id,
      occurred:'2026-12-30T12:00:00',account_amount:1250,incoming_amount:null,default_amount:1250,
      transaction_amount:1250,transaction_currency:'NIO',tags:'',comment:'Prueba'});
    const workbook=await exportWorkbook(source.db);
    const xlsx=require('xlsx'), book=xlsx.read(workbook,{type:'base64'});
    assert.deepEqual(book.SheetNames,['Expenses','Income','Transfers']);
    const rows=xlsx.utils.sheet_to_json(book.Sheets.Expenses,{header:1});
    assert.match(rows[0][0],/expenses list for the period/);
    assert.equal(rows[1][0],'Date and time');
    assert.equal(rows[1][3],'Amount in default currency');
    assert.equal(typeof rows[2][0],'number');
    assert.equal(await importWorkbook(target.db,workbook),1);
    assert.equal(await importWorkbook(target.db,workbook),0);
    const restored=await readData(target.db);
    assert.equal(balance(restored.accounts[0],restored.movements),48750);
  } finally {source.sqlite.close();target.sqlite.close();}
});

test('Excel imports expenses without an account name into the selected account',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    await saveSettings(db,{selected_account:'2'});
    const xlsx=require('xlsx'), book=xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(book,xlsx.utils.json_to_sheet([
      {Date:'2026-12-30',Category:'Alimentación',Amount:25,Currency:'NIO'}
    ]),'Expenses');
    const file=xlsx.write(book,{type:'base64',bookType:'xlsx'});
    assert.equal(await importWorkbook(db,file),1);
    const data=await readData(db);
    assert.equal(data.movements[0].account_id,2);
    assert.equal(balance(data.accounts.find(a=>a.id===2),data.movements),-2500);
  } finally {sqlite.close();}
});

test('reference Excel imports all rows and can be reimported', {skip:!process.env.REFERENCE_XLSX},async()=>{
  const {db,sqlite}=adapter(), target=adapter();
  try {
    const xlsx=require('xlsx'), book=xlsx.readFile(process.env.REFERENCE_XLSX);
    const expected=['Expenses','Income','Transfers'].reduce((n,s)=>
      n+xlsx.utils.sheet_to_json(book.Sheets[s],{range:1}).length,0);
    await migrate(db);
    const input=fs.readFileSync(process.env.REFERENCE_XLSX).toString('base64');
    assert.equal(await importWorkbook(db,input),expected);
    assert.equal(await importWorkbook(db,input),0);
    assert.equal((await readData(db)).movements.length,expected);
    const output=await exportWorkbook(db);
    const exported=xlsx.read(output,{type:'base64'});
    assert.deepEqual(exported.SheetNames,['Expenses','Income','Transfers']);
    await migrate(target.db);
    assert.equal(await importWorkbook(target.db,output),expected);
    const before=await readData(db), after=await readData(target.db);
    for(const a of before.accounts) {
      const restored=after.accounts.find(b=>b.name===a.name&&b.currency===a.currency);
      assert.ok(restored);
      assert.equal(balance(restored,after.movements),balance(a,before.movements));
    }
  } finally {sqlite.close();target.sqlite.close();}
});

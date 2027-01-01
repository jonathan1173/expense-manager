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
const {budgetRange,parseBudgetAmount,readBudget,readBudgetPeriod,saveBudget,spentByCategory,historicalAverage}=require('../src/data/budgets.ts');
const {readGoals,saveGoal,deleteGoal,goalProgress}=require('../src/data/goals.ts');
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

test('weekly and monthly budgets persist independently and track actual spending',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    const data=await readData(db), id=data.categories.find(c=>c.kind==='expense').id;
    const date='2026-12-31';
    assert.deepEqual(budgetRange(date,'week'),['2026-12-28','2027-01-03']);
    assert.deepEqual(budgetRange(date,'month'),['2026-12-01','2026-12-31']);
    assert.equal(parseBudgetAmount('140,25'),14025);
    assert.ok(Number.isNaN(parseBudgetAmount('-10')));
    await saveBudget(db,'week',date,40200,{[id]:42700});
    await saveBudget(db,'month',date,150000,{[id]:50000});
    assert.equal((await readBudget(db,'week',date)).limits[id],42700);
    assert.equal((await readBudget(db,'month',date)).amount,150000);
    assert.equal(await readBudgetPeriod(db),'month');
    assert.equal(await readBudget(db,'week','2027-01-04'),null);
    const base={kind:'expense',account_id:1,incoming_id:null,category_id:id,account_amount:10000,
      incoming_amount:null,default_amount:10000,transaction_amount:10000,transaction_currency:'NIO',tags:'',comment:''};
    await saveMovement(db,{...base,occurred:'2026-12-30T12:00:00'});
    await saveMovement(db,{...base,occurred:'2026-12-20T12:00:00'});
    const movements=(await readData(db)).movements;
    assert.equal(spentByCategory(movements,'2026-12-28','2027-01-03')[id],10000);
    assert.equal(historicalAverage(movements,id,'2026-12-28','week'),2500);
    await assert.rejects(()=>saveBudget(db,'week',date,-1,{}));
  } finally {sqlite.close();}
});

test('category goals have independent periods and can be edited or removed',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    const data=await readData(db), [a,b]=data.categories.filter(c=>c.kind==='expense');
    await saveGoal(db,{category_id:a.id,period:'month',amount:14000});
    await saveGoal(db,{category_id:b.id,period:'week',amount:5000});
    await assert.rejects(()=>saveGoal(db,{category_id:a.id,period:'week',amount:100}));
    await assert.rejects(()=>saveGoal(db,{category_id:data.categories.find(c=>c.kind==='income').id,period:'week',amount:100}));
    const base={kind:'expense',account_id:1,incoming_id:null,category_id:a.id,account_amount:1000,
      incoming_amount:null,default_amount:1000,transaction_amount:1000,transaction_currency:'NIO',tags:'',comment:''};
    await saveMovement(db,{...base,occurred:'2026-12-20T12:00:00'});
    await saveMovement(db,{...base,occurred:'2026-12-30T12:00:00'});
    await saveMovement(db,{...base,category_id:b.id,occurred:'2026-12-20T12:00:00'});
    await saveMovement(db,{...base,category_id:b.id,occurred:'2026-12-30T12:00:00'});
    const progress=goalProgress(await readGoals(db),(await readData(db)).movements,'2026-12-31');
    assert.equal(progress.find(g=>g.category_id===a.id).spent,2000);
    assert.equal(progress.find(g=>g.category_id===b.id).spent,1000);
    await saveGoal(db,{category_id:a.id,period:'week',amount:20000},true);
    assert.equal((await readGoals(db)).find(g=>g.category_id===a.id).period,'week');
    await deleteGoal(db,b.id);
    assert.equal((await readGoals(db)).length,1);
  } finally {sqlite.close();}
});

test('legacy budget limits migrate once into category goals',async()=>{
  const {db,sqlite}=adapter();
  try {
    await migrate(db);
    const id=(await readData(db)).categories[0].id;
    await saveBudget(db,'week','2026-12-31',50000,{[id]:10000});
    await saveBudget(db,'month','2026-12-31',100000,{[id]:30000});
    await db.runAsync("DELETE FROM settings WHERE key='category_goals_v1'");
    await migrate(db);
    assert.deepEqual((await readGoals(db)).map(g=>({...g})),[{category_id:id,period:'month',amount:30000}]);
    await deleteGoal(db,id);await migrate(db);
    assert.deepEqual(await readGoals(db),[]);
  } finally {sqlite.close();}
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

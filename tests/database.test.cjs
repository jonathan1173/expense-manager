const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const ts=require('typescript');
require.extensions['.ts']=(module,file)=>{
  const source=fs.readFileSync(file,'utf8');
  module._compile(ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}),file);
};
const {migrate,saveMovement,readData,balance,cents}=require('../src/data/database.ts');
const {rangeFor,shiftDate,validDate}=require('../src/data/periods.ts');
function adapter() {
  const sqlite=new DatabaseSync(':memory:');
  const db={
    execAsync:async sql=>sqlite.exec(sql),
    runAsync:async (sql,...args)=>sqlite.prepare(sql).run(...args),
    getFirstAsync:async (sql,...args)=>sqlite.prepare(sql).get(...args)??null,
    getAllAsync:async (sql,...args)=>sqlite.prepare(sql).all(...args),
    withExclusiveTransactionAsync:async fn=>{
      sqlite.exec('BEGIN');
      try {await fn(db);sqlite.exec('COMMIT');} catch(e){sqlite.exec('ROLLBACK');throw e;}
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

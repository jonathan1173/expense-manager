import type { SQLiteDatabase } from 'expo-sqlite';

export type Kind = 'expense' | 'income' | 'transfer';
export type Currency = 'NIO' | 'USD';
export type Account = { id: number; name: string; currency: Currency; opening: number; color: string };
export type Category = { id: number; name: string; kind: 'expense' | 'income'; color: string; icon: string };
export type Movement = {
  id: number; kind: Kind; account_id: number; incoming_id: number | null;
  category_id: number | null; occurred: string; account_amount: number;
  incoming_amount: number | null; default_amount: number; transaction_amount: number;
  transaction_currency: Currency; tags: string; comment: string;
};
export type MovementInput = Omit<Movement, 'id'>;

const expenseCategories = [
  ['Educación', '#bd713e', '🎓'], ['Regalos', '#db4c8a', '🎁'],
  ['Alimentación', '#e9b900', '🛒'], ['Familia', '#ed8400', '♧'],
  ['Higiene', '#708668', '◈'], ['Transporte', '#61a643', '🚗'],
  ['Salud', '#7354d4', '✚'], ['Vivienda', '#458ed0', '⌂'],
  ['Servicios', '#888b85', '⚡'], ['Otros', '#c49a21', '●'],
];
const incomeCategories = [
  ['Salario', '#52aa81', '💼'], ['Regalo', '#db4c8a', '🎁'],
  ['Préstamo', '#7354d4', '💵'], ['Ventas', '#458ed0', '▣'], ['Otros', '#c49a21', '●'],
];

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, currency TEXT NOT NULL CHECK(currency IN ('NIO','USD')),
      opening INTEGER NOT NULL DEFAULT 0, color TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('expense','income')),
      color TEXT NOT NULL, icon TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('expense','income','transfer')),
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      incoming_id INTEGER REFERENCES accounts(id), category_id INTEGER REFERENCES categories(id),
      occurred TEXT NOT NULL, account_amount INTEGER NOT NULL CHECK(account_amount > 0),
      incoming_amount INTEGER, default_amount INTEGER NOT NULL CHECK(default_amount > 0),
      transaction_amount INTEGER NOT NULL CHECK(transaction_amount > 0),
      transaction_currency TEXT NOT NULL CHECK(transaction_currency IN ('NIO','USD')),
      tags TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '',
      CHECK((kind = 'transfer' AND incoming_id IS NOT NULL AND incoming_id != account_id AND incoming_amount > 0)
         OR (kind != 'transfer' AND category_id IS NOT NULL AND incoming_id IS NULL))
    );
    CREATE INDEX IF NOT EXISTS movement_date ON movements(occurred);
    CREATE INDEX IF NOT EXISTS movement_account ON movements(account_id);
    CREATE TABLE IF NOT EXISTS movement_photos (
      movement_id INTEGER NOT NULL REFERENCES movements(id) ON DELETE CASCADE,
      position INTEGER NOT NULL, image_data TEXT NOT NULL,
      PRIMARY KEY(movement_id,position)
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS budgets (
      period TEXT NOT NULL CHECK(period IN ('week','month')),
      start TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount >= 0),
      PRIMARY KEY(period,start)
    );
    CREATE TABLE IF NOT EXISTS budget_limits (
      period TEXT NOT NULL, start TEXT NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL CHECK(amount >= 0),
      PRIMARY KEY(period,start,category_id),
      FOREIGN KEY(period,start) REFERENCES budgets(period,start) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS category_goals (
      category_id INTEGER PRIMARY KEY REFERENCES categories(id) ON DELETE CASCADE,
      period TEXT NOT NULL CHECK(period IN ('week','month')),
      amount INTEGER NOT NULL CHECK(amount > 0)
    );
  `);
  const seeded = await db.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'seeded'");
  if (!seeded) await db.withTransactionAsync(async () => {
    const tx=db;
    for (const [name, color] of [['Billetera','#bd713e'],['Banpro','#67a845'],['Lafice','#7354d4']]) {
      await tx.runAsync('INSERT INTO accounts(name,currency,opening,color) VALUES (?, ?, 0, ?)', name, 'NIO', color);
    }
    for (const [kind, entries] of [['expense',expenseCategories], ['income',incomeCategories]] as const) {
      for (const [name,color,icon] of entries) {
        await tx.runAsync('INSERT INTO categories(name,kind,color,icon) VALUES (?,?,?,?)',name,kind,color,icon);
      }
    }
    await tx.runAsync("INSERT INTO settings(key,value) VALUES ('seeded','1')");
  });
  const updated=await db.getFirstAsync("SELECT value FROM settings WHERE key='categories_v2'");
  if (!updated) await db.withTransactionAsync(async()=>{
    const additions=[
      ['Compras','expense','#67a845','shopping'],['Ocio','expense','#bc67ad','leisure'],
      ['Ropa','expense','#ae18ed','clothing'],['Comunicación','expense','#f36e64','phone'],
      ['Ahorro','income','#087eff','savings'],['Negocio','income','#f7862c','savings'],
      ['Cobro','income','#bd713e','💵'],
    ];
    for(const [name,kind,color,icon] of additions)
      await db.runAsync('INSERT INTO categories(name,kind,color,icon) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name=? AND kind=?)',name,kind,color,icon,name,kind);
    await db.runAsync("INSERT INTO settings(key,value) VALUES ('categories_v2','1')");
  });
  const goalsMigrated=await db.getFirstAsync("SELECT value FROM settings WHERE key='category_goals_v1'");
  if(!goalsMigrated) await db.withTransactionAsync(async()=>{
    await db.execAsync(`INSERT OR IGNORE INTO category_goals(category_id,period,amount)
      SELECT l.category_id,l.period,l.amount FROM budget_limits l
      JOIN categories c ON c.id=l.category_id
      WHERE l.amount>0 AND c.kind='expense'
      ORDER BY CASE WHEN l.period=COALESCE((SELECT value FROM settings WHERE key='budget_period'),'week') THEN 0 ELSE 1 END,
        l.start DESC`);
    await db.runAsync("INSERT INTO settings(key,value) VALUES ('category_goals_v1','1')");
  });
}

export async function readData(db: SQLiteDatabase) {
  const [accounts, categories, movements, settings] = await Promise.all([
    db.getAllAsync<Account>('SELECT * FROM accounts ORDER BY id'),
    db.getAllAsync<Category>('SELECT * FROM categories ORDER BY id'),
    db.getAllAsync<Movement>('SELECT * FROM movements ORDER BY occurred DESC, id DESC'),
    db.getAllAsync<{key:string;value:string}>('SELECT key,value FROM settings'),
  ]);
  const preferences=new Map(settings.map(s=>[s.key,s.value]));
  const stored=preferences.get('selected_account');
  const selectedAccount=stored==='total'?null:accounts.find(a=>a.id===Number(stored??1))?.id??accounts[0]?.id??null;
  return {accounts, categories, movements, hideBalance: preferences.get('hide_balance') === '1', selectedAccount,
    profileName:preferences.get('profile_name')||'Mi perfil'};
}
export async function saveSettings(db:SQLiteDatabase,settings:Record<string,string>) {
  await db.withTransactionAsync(async()=>{
    for(const [key,value] of Object.entries(settings))
      await db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES (?,?)',key,value);
  });
}

export async function saveMovement(db: SQLiteDatabase, data: MovementInput, id?: number) {
  const values = [data.kind,data.account_id,data.incoming_id,data.category_id,data.occurred,
    data.account_amount,data.incoming_amount,data.default_amount,data.transaction_amount,
    data.transaction_currency,data.tags,data.comment];
  if (id != null) {
    await db.runAsync(`UPDATE movements SET kind=?,account_id=?,incoming_id=?,category_id=?,occurred=?,
      account_amount=?,incoming_amount=?,default_amount=?,transaction_amount=?,transaction_currency=?,tags=?,comment=? WHERE id=?`, ...values, id);
    return id;
  } else {
    const result=await db.runAsync(`INSERT INTO movements(kind,account_id,incoming_id,category_id,occurred,account_amount,
      incoming_amount,default_amount,transaction_amount,transaction_currency,tags,comment) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, ...values);
    return result.lastInsertRowId;
  }
}
export async function readPhotos(db:SQLiteDatabase,id:number) {
  const rows=await db.getAllAsync<{image_data:string}>('SELECT image_data FROM movement_photos WHERE movement_id=? ORDER BY position',id);
  return rows.map(r=>r.image_data);
}
export async function saveMovementWithPhotos(db:SQLiteDatabase,data:MovementInput,photos:string[],id?:number) {
  await db.withTransactionAsync(async()=>{
    const movementId=await saveMovement(db,data,id);
    await db.runAsync('DELETE FROM movement_photos WHERE movement_id=?',movementId);
    for(let i=0;i<photos.length;i++)
      await db.runAsync('INSERT INTO movement_photos(movement_id,position,image_data) VALUES (?,?,?)',movementId,i,photos[i]);
  });
}

export function balance(account: Account, movements: Movement[]) {
  return movements.reduce((sum, m) => {
    if (m.account_id === account.id) sum += m.kind === 'income' ? m.account_amount : -m.account_amount;
    if (m.kind === 'transfer' && m.incoming_id === account.id) sum += m.incoming_amount ?? 0;
    return sum;
  }, account.opening);
}

export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function localTime(d = new Date()) {
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
export function money(cents: number, currency: Currency = 'NIO') {
  return `${cents < 0 ? '−' : ''}${currency === 'NIO' ? 'C$' : 'US$'}${(Math.abs(cents)/100).toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits: cents % 100 ? 2 : 0})}`;
}
export function cents(s: string) {
  const normalized = s.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized)*100);
}

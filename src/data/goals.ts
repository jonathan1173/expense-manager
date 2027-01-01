import type {SQLiteDatabase} from 'expo-sqlite';
import {Movement,localDate} from './database';
import {BudgetPeriod,budgetRange,spentByCategory} from './budgets';

export type CategoryGoal={category_id:number;period:BudgetPeriod;amount:number};
export function goalProgress(goals:CategoryGoal[],movements:Movement[],date=localDate()) {
  const week=budgetRange(date,'week'), month=budgetRange(date,'month');
  const spent={week:spentByCategory(movements,...week),month:spentByCategory(movements,...month)};
  return goals.map(goal=>({...goal,spent:spent[goal.period][goal.category_id]??0,
    start:(goal.period==='week'?week:month)[0],end:(goal.period==='week'?week:month)[1]}));
}
export async function readGoals(db:SQLiteDatabase) {
  return db.getAllAsync<CategoryGoal>('SELECT category_id,period,amount FROM category_goals ORDER BY category_id');
}
export async function saveGoal(db:SQLiteDatabase,goal:CategoryGoal,editing=false) {
  if(!Number.isSafeInteger(goal.category_id)||!Number.isSafeInteger(goal.amount)||goal.amount<=0||
    !['week','month'].includes(goal.period)) throw new Error('Ingresa una meta válida.');
  const result=editing?
    await db.runAsync('UPDATE category_goals SET period=?,amount=? WHERE category_id=?',goal.period,goal.amount,goal.category_id):
    await db.runAsync(`INSERT INTO category_goals(category_id,period,amount)
      SELECT id,?,? FROM categories WHERE id=? AND kind='expense'`,goal.period,goal.amount,goal.category_id);
  if(!result.changes) throw new Error('No se encontró la categoría o la meta.');
}
export async function deleteGoal(db:SQLiteDatabase,categoryId:number) {
  await db.runAsync('DELETE FROM category_goals WHERE category_id=?',categoryId);
}

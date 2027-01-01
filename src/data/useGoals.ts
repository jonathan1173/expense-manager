import {useCallback,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {CategoryGoal,readGoals} from './goals';

export function useGoals() {
  const db=useSQLiteContext();
  const [goals,setGoals]=useState<CategoryGoal[]|null>(null),[error,setError]=useState('');
  const refresh=useCallback(async()=>{
    try {setGoals(await readGoals(db));setError('');}
    catch {setError('No se pudieron cargar las metas.');}
  },[db]);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  return {db,goals,error,refresh};
}

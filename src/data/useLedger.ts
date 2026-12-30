import {useCallback,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {readData} from './database';

export function useLedger() {
  const db=useSQLiteContext();
  const [data,setData]=useState<Awaited<ReturnType<typeof readData>>|null>(null);
  const [error,setError]=useState('');
  const refresh=useCallback(async()=>{
    try {setData(await readData(db));setError('');}
    catch {setError('No se pudieron cargar los datos locales.');}
  },[db]);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  return {db,data,error,refresh};
}

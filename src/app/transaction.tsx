import {useEffect,useState} from 'react';
import {ActivityIndicator,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Kind,Movement,readData,readPhotos,saveMovementWithPhotos} from '../data/database';
import {TransactionEditor} from '../components/TransactionEditor';
import {TransferEditor} from '../components/TransferEditor';
import {Label,TextAction,colors} from '../components/UI';

import {useTheme} from '../components/Theme';

export default function Transaction() {
  useTheme();
  const db=useSQLiteContext();
  const params=useLocalSearchParams<{kind?:string;id?:string}>();
  const [state,setState]=useState<{data:Awaited<ReturnType<typeof readData>>;initial?:Movement;photos:string[]}|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    void (async()=>{
      try {
        const data=await readData(db);
        const id=params.id?Number(params.id):undefined;
        const initial=id===undefined?undefined:data.movements.find(m=>m.id===id);
        if(id!==undefined && !initial) throw new Error('Movimiento no encontrado.');
        const photos=id===undefined?[]:await readPhotos(db,id);
        if(active) setState({data,initial,photos});
      } catch {if(active)setError('No se pudo abrir el movimiento.');}
    })();
    return ()=>{active=false;};
  },[db,params.id]);
  const close=()=>{if(router.canGoBack())router.back();else router.replace('/');};
  if(error) return <View style={{flex:1,backgroundColor:colors.bg,justifyContent:'center',alignItems:'center'}}>
    <Label>{error}</Label><TextAction title="Volver" onPress={close}/></View>;
  if(!state) return <View style={{flex:1,backgroundColor:colors.bg,justifyContent:'center'}}><ActivityIndicator color={colors.accent}/></View>;
  const kind:Kind=params.kind==='income'||params.kind==='transfer'?params.kind:'expense';
  if((state.initial?.kind??kind)==='transfer') return <TransferEditor accounts={state.data.accounts}
    initial={state.initial} photos={state.photos} onClose={close}
    onSave={async (movement,photos,id)=>{await saveMovementWithPhotos(db,movement,photos,id);close();}}/>;
  return <TransactionEditor kind={kind} initial={state.initial} initialPhotos={state.photos}
    accounts={state.data.accounts} categories={state.data.categories} accountId={state.data.selectedAccount}
    lastDate={state.data.movements[0]?.occurred.slice(0,10)} onClose={close}
    onSave={async (movement,photos,id)=>{await saveMovementWithPhotos(db,movement,photos,id);close();}} />;
}

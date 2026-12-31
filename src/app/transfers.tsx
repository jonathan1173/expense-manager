import {useState} from 'react';
import {ScrollView,View} from 'react-native';
import {router} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Movement,money} from '../data/database';
import {useLedger} from '../data/useLedger';
import {PageHeader,RoundAdd} from '../components/AppNavigation';
import {Label,Sheet,TextAction,colors,ui} from '../components/UI';

import {useTheme} from '../components/Theme';

export default function Transfers() {
  useTheme();
  const {db,data,error,refresh}=useLedger(), insets=useSafeAreaInsets();
  const [removing,setRemoving]=useState<Movement|null>(null);
  const [failure,setFailure]=useState('');
  async function remove() {
    if(!removing)return;
    try {await db.runAsync('DELETE FROM movements WHERE id=?',removing.id);setRemoving(null);await refresh();}
    catch {setFailure('No se pudo eliminar la transferencia.');}
  }
  const create=()=>router.push({pathname:'/transaction',params:{kind:'transfer'}});
  const transfers=data?.movements.filter(m=>m.kind==='transfer')??[];
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Historial de transferencias" onBack={()=>{if(router.canGoBack())router.back();else router.replace('/accounts');}}/>
    <ScrollView contentContainerStyle={{padding:16,width:'100%',maxWidth:600,alignSelf:'center'}}>
      {!transfers.length && <Label style={{textAlign:'center',color:colors.muted,marginVertical:32}}>Aún no hay transferencias.</Label>}
      {transfers.map(m=>{
        const from=data?.accounts.find(a=>a.id===m.account_id), to=data?.accounts.find(a=>a.id===m.incoming_id);
        return <View key={m.id} style={{backgroundColor:colors.card,borderRadius:11,padding:13,marginBottom:9}}>
          <Label style={{fontSize:18,fontWeight:'700'}}>{from?.name} → {to?.name}</Label>
          <Label style={{color:colors.accent,marginTop:4}}>{money(m.account_amount,from?.currency)} → {money(m.incoming_amount??0,to?.currency)}</Label>
          <Label style={{fontSize:13,color:colors.muted,marginTop:5}}>{m.occurred.slice(0,10)} · {m.occurred.slice(11,16)}</Label>
          {!!m.comment && <Label style={{marginTop:5}}>{m.comment}</Label>}
          <View style={{flexDirection:'row',justifyContent:'flex-end'}}>
            <TextAction title="Editar" onPress={()=>router.push({pathname:'/transaction',params:{kind:'transfer',id:String(m.id)}})}/>
            <TextAction title="Eliminar" onPress={()=>{setFailure('');setRemoving(m);}}/>
          </View>
        </View>;
      })}
      {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    </ScrollView>
    <View style={{paddingBottom:insets.bottom}}><RoundAdd label="Nueva transferencia" onPress={create}/></View>
    {removing && <Sheet visible title="Eliminar transferencia" onClose={()=>setRemoving(null)}>
      <Label>Se eliminará este registro y se recalcularán los saldos de ambas cuentas.</Label>
      {!!failure && <Label style={{color:'#ff9990'}}>{failure}</Label>}
      <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={()=>setRemoving(null)}/><TextAction title="Eliminar" onPress={remove}/></View>
    </Sheet>}
  </View>;
}

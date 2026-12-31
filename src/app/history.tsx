import {useLocalSearchParams,router} from 'expo-router';
import {Alert,ScrollView,View} from 'react-native';
import {useLedger} from '../data/useLedger';
import {Kind,money} from '../data/database';
import {PageHeader} from '../components/AppNavigation';
import {CategoryBadge} from '../components/Management';
import {Action,Label,TextAction,colors} from '../components/UI';

import {useTheme} from '../components/Theme';

export default function History() {
  useTheme();
  const params=useLocalSearchParams<{account?:string;category?:string;kind?:Kind;start?:string;end?:string}>();
  const {db,data,refresh,error}=useLedger();
  const list=data?.movements.filter(m=>
    (!params.account||params.account==='total'||m.account_id===Number(params.account)||m.incoming_id===Number(params.account))&&
    (!params.category||m.category_id===Number(params.category))&&(!params.kind||m.kind===params.kind)&&
    (!params.start||m.occurred.slice(0,10)>=params.start)&&(!params.end||m.occurred.slice(0,10)<=params.end))??[];
  function remove(id:number) {
    Alert.alert('Eliminar movimiento','Esta acción elimina el registro de la base de datos.',[
      {text:'Cancelar',style:'cancel'},{text:'Eliminar',style:'destructive',onPress:()=>{void db.runAsync('DELETE FROM movements WHERE id=?',id).then(refresh).catch(()=>Alert.alert('No se pudo eliminar el movimiento.'));}}
    ]);
  }
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Movimientos"/>
    <ScrollView contentContainerStyle={{padding:16,gap:10}}>
      {data && !list.length && <Label style={{color:colors.muted}}>No hay movimientos para esta selección.</Label>}
      {list.map(m=>{
        const cat=data?.categories.find(c=>c.id===m.category_id),acc=data?.accounts.find(a=>a.id===m.account_id);
        const incoming=data?.accounts.find(a=>a.id===m.incoming_id);
        return <View key={m.id} style={{backgroundColor:colors.card,borderRadius:16,borderWidth:1,borderColor:colors.line,padding:14}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
            {cat && <CategoryBadge category={cat}/>}
            <View style={{flex:1}}><Label>{cat?.name??'Transferencia'}</Label>
              <Label style={{fontSize:13,color:colors.muted}}>{m.occurred.slice(0,16)} · {acc?.name}{incoming?' → '+incoming.name:''}</Label></View>
            <Label>{m.kind==='income'?'+':'−'}{money(m.account_amount,acc?.currency)}</Label>
          </View>
          {!!m.comment && <Label style={{fontSize:14,color:colors.muted,marginTop:8}}>{m.comment}</Label>}
          {!!m.tags && <Label style={{fontSize:13,color:colors.muted}}>{m.tags}</Label>}
          <View style={{flexDirection:'row',justifyContent:'flex-end'}}>
            <TextAction title="Editar" onPress={()=>router.push({pathname:'/transaction',params:{kind:m.kind,id:String(m.id)}})}/>
            <TextAction title="Eliminar" onPress={()=>remove(m.id)}/>
          </View>
        </View>;
      })}
      {!!error && <Label>{error}</Label>}
      <Action onPress={()=>router.push({pathname:'/transaction',params:{kind:params.kind??'expense'}})}>
        <Label style={{color:colors.accent}}>Nuevo movimiento</Label>
      </Action>
    </ScrollView>
  </View>;
}

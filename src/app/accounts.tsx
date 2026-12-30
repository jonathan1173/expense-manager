import {useState} from 'react';
import {ActivityIndicator,ScrollView,View} from 'react-native';
import {router} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Account,balance,money} from '../data/database';
import {useLedger} from '../data/useLedger';
import {AppDrawer,PageHeader,RoundAdd} from '../components/AppNavigation';
import {AccountForm} from '../components/Management';
import {OutlineIcon} from '../components/OutlineIcon';
import {Action,Glyph,Label,colors} from '../components/UI';

export default function Accounts() {
  const {db,data,error,refresh}=useLedger(), insets=useSafeAreaInsets();
  const [drawer,setDrawer]=useState(false);
  const [editing,setEditing]=useState<Account|true|null>(null);
  const total=(currency:'NIO'|'USD')=>data?.accounts.filter(a=>a.currency===currency).reduce((n,a)=>n+balance(a,data.movements),0)??0;
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Cuentas" onMenu={()=>setDrawer(true)}/>
    {!data?<View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color={colors.accent}/></View>:
      <>
        <ScrollView contentContainerStyle={{padding:16,paddingBottom:20,width:'100%',maxWidth:600,alignSelf:'center'}}>
          <View style={{alignItems:'center',marginVertical:16}}>
            <Label style={{fontSize:18,color:colors.muted}}>Total</Label>
            {(['NIO','USD'] as const).filter(c=>c==='NIO'||data.accounts.some(a=>a.currency==='USD')).map(c=>
              <Label key={c} style={{fontSize:c==='NIO'?32:20,fontWeight:'700'}}>{data.hideBalance?'••••':money(total(c),c)}</Label>)}
          </View>
          <View style={{flexDirection:'row',justifyContent:'space-around',marginBottom:22}}>
            {[
              {title:'Historial de transferencias',icon:'◷',open:()=>router.push('/transfers')},
              {title:'Nueva transferencia',icon:'⇄',open:()=>router.push({pathname:'/transaction',params:{kind:'transfer'}})},
            ].map(item=><Action key={item.title} onPress={item.open} style={{flex:1,alignItems:'center',gap:6,padding:5}}>
              <View style={{width:48,height:48,borderRadius:15,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'}}>
                <Label style={{fontSize:27,color:'#fafbf5'}}>{item.icon}</Label></View>
              <Label style={{fontSize:14,textAlign:'center',fontWeight:'700'}}>{item.title}</Label>
            </Action>)}
          </View>
          {data.accounts.map(a=><Action key={a.id} onPress={()=>setEditing(a)} style={{flexDirection:'row',alignItems:'center',gap:12,
            backgroundColor:colors.card,borderRadius:11,padding:12,marginBottom:8}}>
            <View style={{width:38,height:38,borderRadius:19,backgroundColor:a.color,alignItems:'center',justifyContent:'center'}}>
              {a.name==='Banpro'?<OutlineIcon icon="bank" size={23}/>:a.name==='Lafice'?<OutlineIcon icon="card" size={23}/>:
                <Glyph name="wallet" size={23} color="#fff"/>}
            </View>
            <Label style={{flex:1,fontSize:17,fontWeight:'700'}}>{a.name}</Label>
            <Label style={{fontSize:17,fontWeight:'700'}}>{data.hideBalance?'••••':money(balance(a,data.movements),a.currency)}</Label>
          </Action>)}
          {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
        </ScrollView>
        <View style={{paddingBottom:insets.bottom}}><RoundAdd label="Nueva cuenta" onPress={()=>setEditing(true)}/></View>
        <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>
        {editing && <AccountForm db={db} initial={editing===true?undefined:editing} movements={data.movements} onDone={refresh} onClose={()=>setEditing(null)}/>}
      </>}
  </View>;
}

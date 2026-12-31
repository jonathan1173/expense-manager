import {useState} from 'react';
import {ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLedger} from '../data/useLedger';
import {AppDrawer,PageHeader,RoundAdd} from '../components/AppNavigation';
import {CategoryBadge,CategoryForm} from '../components/Management';
import {Action,Label,colors} from '../components/UI';

import {useTheme} from '../components/Theme';

export default function Categories() {
  useTheme();
  const {db,data,error,refresh}=useLedger(), insets=useSafeAreaInsets();
  const [drawer,setDrawer]=useState(false), [adding,setAdding]=useState(false);
  const [kind,setKind]=useState<'expense'|'income'>('expense');
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Categorías" onMenu={()=>setDrawer(true)}/>
    <View style={{flexDirection:'row',padding:12}}>
      {(['expense','income'] as const).map(k=><Action key={k} onPress={()=>setKind(k)} style={{flex:1,alignItems:'center',padding:8,
        borderBottomWidth:2,borderColor:kind===k?colors.accent:'transparent'}}>
        <Label style={{color:kind===k?colors.accent:colors.muted}}>{k==='expense'?'Gastos':'Ingresos'}</Label></Action>)}
    </View>
    <ScrollView contentContainerStyle={{padding:16}}>
      {data?.categories.filter(c=>c.kind===kind).map(c=><View key={c.id} style={{flexDirection:'row',alignItems:'center',gap:12,
        backgroundColor:colors.card,borderRadius:10,padding:10,marginBottom:8}}>
        <CategoryBadge category={c}/><Label>{c.name}</Label>
      </View>)}
      {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    </ScrollView>
    <View style={{paddingBottom:insets.bottom}}><RoundAdd label="Nueva categoría" onPress={()=>setAdding(true)}/></View>
    {data && <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>}
    {adding && <CategoryForm db={db} onDone={refresh} onClose={()=>setAdding(false)}/>}
  </View>;
}

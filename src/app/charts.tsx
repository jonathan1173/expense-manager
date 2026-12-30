import {useState} from 'react';
import {ScrollView,View,useWindowDimensions} from 'react-native';
import {useLedger} from '../data/useLedger';
import {localDate,money} from '../data/database';
import {periodLabel,rangeFor,shiftDate} from '../data/periods';
import {AppDrawer,PageHeader} from '../components/AppNavigation';
import {CategoryBadge} from '../components/Management';
import {Action,Donut,Glyph,Label,colors} from '../components/UI';

export default function Charts() {
  const {data,error}=useLedger(), {width}=useWindowDimensions();
  const [drawer,setDrawer]=useState(false), [date,setDate]=useState(localDate());
  const [kind,setKind]=useState<'expense'|'income'>('expense');
  const [start,end]=rangeFor(date,'Mes',['','']);
  const totals=new Map<number,number>();
  for(const m of data?.movements??[]) {
    if(m.kind===kind && m.category_id!==null && m.occurred.slice(0,10)>=start && m.occurred.slice(0,10)<=end)
      totals.set(m.category_id,(totals.get(m.category_id)??0)+m.default_amount);
  }
  const groups=(data?.categories??[]).filter(c=>totals.has(c.id)).map(c=>({...c,amount:totals.get(c.id)!})).sort((a,b)=>b.amount-a.amount);
  const total=groups.reduce((sum,g)=>sum+g.amount,0);
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Gráficos" onMenu={()=>setDrawer(true)}/>
    <ScrollView contentContainerStyle={{padding:16,width:'100%',maxWidth:600,alignSelf:'center'}}>
      <View style={{flexDirection:'row'}}>
        {(['expense','income'] as const).map(k=><Action key={k} onPress={()=>setKind(k)} style={{flex:1,alignItems:'center',padding:10,
          borderBottomWidth:2,borderColor:kind===k?colors.accent:'transparent'}}><Label>{k==='expense'?'Gastos':'Ingresos'}</Label></Action>)}
      </View>
      <View style={{backgroundColor:colors.card,borderRadius:18,padding:14,alignItems:'center',marginVertical:12}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',width:'100%',marginBottom:12}}>
          <Action onPress={()=>setDate(shiftDate(date,'Mes',-1))}><Glyph name="left" size={28}/></Action>
          <Label style={{fontSize:18}}>{periodLabel(date,'Mes',['',''])}</Label>
          <Action disabled={start>=rangeFor(localDate(),'Mes',['',''])[0]} onPress={()=>setDate(shiftDate(date,'Mes',1))}>
            <Glyph name="right" size={28}/></Action>
        </View>
        <Donut size={Math.min(width*.65,280)} slices={groups} center={total?money(total):'Sin movimientos'}/>
      </View>
      {groups.map(g=><View key={g.id} style={{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.card,borderRadius:10,padding:10,marginBottom:8}}>
        <CategoryBadge category={g}/><Label style={{flex:1}}>{g.name}</Label><Label>{money(g.amount)}</Label>
      </View>)}
      {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    </ScrollView>
    {data && <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>}
  </View>;
}

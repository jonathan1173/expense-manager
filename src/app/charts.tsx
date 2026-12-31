import {Fragment,useMemo,useState} from 'react';
import {ScrollView,View,useWindowDimensions} from 'react-native';
import Svg,{Line,Rect} from 'react-native-svg';
import {ChartColumn,ChartPie} from 'lucide-react-native';
import {useLedger} from '../data/useLedger';
import {localDate,money} from '../data/database';
import {Period,periodLabel,rangeFor,shiftDate,parseDate} from '../data/periods';
import {AppDrawer,PageHeader} from '../components/AppNavigation';
import {CategoryBadge} from '../components/Management';
import {Action,Donut,Glyph,Label,colors} from '../components/UI';
import {useTheme} from '../components/Theme';

type Scope='general'|'expense'|'income';
type Grain=Extract<Period,'Día'|'Semana'|'Mes'|'Año'>;
const series=[
  {name:'Ingresos',color:'#36a58b'},
  {name:'Gastos',color:'#e9ad29'},
  {name:'Ganancia',color:'#579ee8'},
  {name:'Pérdida',color:'#f07852'},
];
const grains:Grain[]=['Año','Mes','Semana','Día'];
const count=5;
function bucketLabel(date:string,grain:Grain) {
  const d=parseDate(date);
  if(grain==='Año') return String(d.getFullYear());
  if(grain==='Mes') return d.toLocaleDateString('es-NI',{month:'short'}).replace('.','');
  return d.toLocaleDateString('es-NI',{day:'numeric',month:'short'}).replace('.','');
}
type Bucket={date:string;start:string;end:string;income:number;expense:number};
function Columns({buckets,scope,selected,onSelect,width,grain}: {
  buckets:Bucket[];scope:Scope;selected:string;onSelect:(s:string)=>void;width:number;grain:Grain;
}) {
  const ids=scope==='general'?[0,1,2,3]:scope==='income'?[0]:[1];
  const values=(b:Bucket)=>[b.income,b.expense,Math.max(0,b.income-b.expense),Math.max(0,b.expense-b.income)];
  const max=Math.max(1,...buckets.flatMap(b=>ids.map(i=>values(b)[i])));
  const w=320,h=180,baseline=166,plotHeight=151,step=w/buckets.length;
  const chartHeight=Math.min(220,width*.58);
  return <View style={{width:'100%'}}>
    <Svg width="100%" height={chartHeight} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      {buckets.map((b,i)=>b.start===selected?<Rect key={b.start} x={i*step+2} y={4} width={step-4}
        height={baseline-4} rx={5} fill={colors.tint} opacity={.55}/>:null)}
      {[0,.25,.5,.75,1].map(t=><Line key={t} x1={0} x2={w} y1={baseline-t*plotHeight} y2={baseline-t*plotHeight}
        stroke={colors.line} strokeWidth={t===0?1.4:.8} strokeDasharray={t===0?undefined:'3 4'}/>)}
      {buckets.map((b,i)=>{
        const barWidth=Math.min(17,(step-12)/ids.length-2), groupWidth=ids.length*(barWidth+2);
        return <Fragment key={b.start}>
          {ids.map((id,j)=>{
            const height=values(b)[id]/max*plotHeight;
            return <Rect key={id} x={i*step+(step-groupWidth)/2+j*(barWidth+2)} y={baseline-height}
              width={barWidth} height={height} rx={2} fill={series[id].color}/>;
          })}
        </Fragment>;
      })}
    </Svg>
    <View style={{position:'absolute',top:0,left:0,right:0,height:chartHeight,flexDirection:'row'}}>
      {buckets.map(b=><Action key={b.start} label={bucketLabel(b.date,grain)} onPress={()=>onSelect(b.date)} style={{flex:1}}><View/></Action>)}
    </View>
    <View style={{flexDirection:'row'}}>
      {buckets.map(b=><Action key={b.start} onPress={()=>onSelect(b.date)} style={{flex:1,alignItems:'center',paddingVertical:8,
        borderBottomWidth:2,borderColor:selected===b.start?colors.accent:'transparent'}}>
        <Label style={{fontSize:12,color:selected===b.start?colors.accent:colors.muted}}>{bucketLabel(b.date,grain)}</Label>
      </Action>)}
    </View>
  </View>;
}

export default function Charts() {
  useTheme();
  const {data,error}=useLedger(), {width}=useWindowDimensions();
  const [drawer,setDrawer]=useState(false),[scope,setScope]=useState<Scope>('general');
  const [grain,setGrain]=useState<Grain>('Mes'),[anchor,setAnchor]=useState(localDate());
  const [selected,setSelected]=useState(localDate()),[view,setView]=useState<'columns'|'donut'>('columns');
  const [detail,setDetail]=useState<'expense'|'income'>('expense');
  const buckets=useMemo(()=>{
    const result:Bucket[]=Array.from({length:count},(_,i)=>{
      const date=shiftDate(anchor,grain,i-count+1),[start,end]=rangeFor(date,grain,['','']);
      return {date,start,end,income:0,expense:0};
    });
    for(const m of data?.movements??[]) {
      if(m.kind==='transfer') continue;
      const date=m.occurred.slice(0,10), bucket=result.find(b=>date>=b.start&&date<=b.end);
      if(bucket) bucket[m.kind]+=m.default_amount;
    }
    return result;
  },[anchor,grain,data?.movements]);
  const [start,end]=rangeFor(selected,grain,['','']);
  const selectedKind=scope==='general'?detail:scope;
  const groups=useMemo(()=>{
    const sums=new Map<number,number>();
    for(const m of data?.movements??[]) if(m.kind===selectedKind&&m.category_id!==null&&m.occurred.slice(0,10)>=start&&m.occurred.slice(0,10)<=end)
      sums.set(m.category_id,(sums.get(m.category_id)??0)+m.default_amount);
    return (data?.categories??[]).filter(c=>sums.has(c.id)).map(c=>({...c,amount:sums.get(c.id)!})).sort((a,b)=>b.amount-a.amount);
  },[data,selectedKind,start,end]);
  const total=groups.reduce((n,g)=>n+g.amount,0);
  const current=buckets.find(b=>b.start===start);
  const donutSlices=scope==='general'?[
    {color:series[0].color,amount:current?.income??0},{color:series[1].color,amount:current?.expense??0}
  ]:groups;
  const today=localDate(), currentStart=rangeFor(today,grain,['',''])[0];
  function move(direction:number) {
    const next=shiftDate(anchor,grain,direction*count);
    const target=rangeFor(next,grain,['',''])[0]>currentStart?today:next;
    setAnchor(target);setSelected(target);
  }
  function changeGrain(g:Grain) {setGrain(g);setAnchor(selected);}
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Gráficos" onMenu={()=>setDrawer(true)}/>
    <ScrollView contentContainerStyle={{padding:16,width:'100%',maxWidth:640,alignSelf:'center',paddingBottom:30}}>
      <View style={{flexDirection:'row',gap:6,marginBottom:12}}>
        {([['general','General'],['expense','Gastos'],['income','Ingresos']] as const).map(([k,title])=>
          <Action key={k} onPress={()=>setScope(k)} style={{flex:1,padding:11,borderRadius:14,alignItems:'center',
            backgroundColor:scope===k?colors.accent:colors.card}}>
            <Label style={{color:scope===k?colors.onAccent:colors.text}}>{title}</Label>
          </Action>)}
      </View>
      <View style={{backgroundColor:colors.card,borderRadius:22,padding:14,borderWidth:1,borderColor:colors.line}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
          <View style={{flexDirection:'row',flex:1,justifyContent:'space-around'}}>
            {grains.map(g=><Action key={g} onPress={()=>changeGrain(g)} style={{paddingVertical:8,borderBottomWidth:2,
              borderColor:grain===g?colors.accent:'transparent'}}>
              <Label style={{fontSize:14,color:grain===g?colors.accent:colors.muted}}>{g}</Label>
            </Action>)}
          </View>
          <View style={{flexDirection:'row',gap:3}}>
            {(['columns','donut'] as const).map(v=><Action key={v} label={v==='columns'?'Ver columnas':'Ver anillo'}
              onPress={()=>setView(v)} style={{padding:7,borderRadius:10,backgroundColor:view===v?colors.tint:'transparent'}}>
              {v==='columns'?<ChartColumn size={19} color={colors.accent}/>:<ChartPie size={19} color={colors.accent}/>}
            </Action>)}
          </View>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginVertical:10}}>
          <Action label="Período anterior" onPress={()=>move(-1)}><Glyph name="left" size={23}/></Action>
          <Label style={{fontSize:16}}>{periodLabel(selected,grain,['',''])}</Label>
          <Action label="Período siguiente" disabled={rangeFor(anchor,grain,['',''])[0]>=currentStart} onPress={()=>move(1)}><Glyph name="right" size={23}/></Action>
        </View>
        {view==='columns'?<Columns buckets={buckets} scope={scope} selected={start} onSelect={setSelected} grain={grain} width={Math.min(width-60,580)}/>:
          <View style={{alignItems:'center',padding:10}}>
            <Donut size={Math.min(width*.58,240)} slices={donutSlices} center={scope==='general'?money((current?.income??0)-(current?.expense??0)):money(total)}/>
          </View>}
        {view==='columns' && <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:10,marginTop:10}}>
          {(scope==='general'?series:scope==='income'?[series[0]]:[series[1]]).map(s=>
            <View key={s.name} style={{flexDirection:'row',alignItems:'center',gap:5}}>
              <View style={{width:10,height:10,borderRadius:5,backgroundColor:s.color}}/>
              <Label style={{fontSize:12,color:colors.muted}}>{s.name}</Label>
            </View>)}
        </View>}
      </View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:10}}>
        <Label style={{fontSize:20,flex:1}}>{periodLabel(selected,grain,['',''])}</Label>
        {scope==='general' && (['expense','income'] as const).map(k=><Action key={k} onPress={()=>setDetail(k)}
          style={{paddingHorizontal:9,paddingVertical:6,borderRadius:12,backgroundColor:detail===k?colors.tint:'transparent'}}>
          <Label style={{fontSize:13,color:detail===k?colors.accent:colors.muted}}>{k==='expense'?'Gastos':'Ingresos'}</Label>
        </Action>)}
      </View>
      {!groups.length && <Label style={{color:colors.muted}}>Sin movimientos en este período.</Label>}
      {groups.map(g=><View key={g.id} style={{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.card,
        borderRadius:16,padding:12,marginBottom:8,borderWidth:1,borderColor:colors.line,borderLeftWidth:4,borderLeftColor:g.color}}>
        <CategoryBadge category={g}/><Label style={{flex:1}}>{g.name}</Label>
        <Label style={{color:colors.muted,fontSize:14}}>{Math.round(g.amount/total*100)}%</Label><Label>{money(g.amount)}</Label>
      </View>)}
      {!!error && <Label>{error}</Label>}
    </ScrollView>
    {data && <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>}
  </View>;
}

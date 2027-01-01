import {useCallback,useEffect,useMemo,useState} from 'react';
import {ScrollView,Switch,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useSQLiteContext} from 'expo-sqlite';
import {router,useFocusEffect} from 'expo-router';
import {Account,Kind,Movement,balance,localDate,money,readData} from '../data/database';
import {Period,periods,periodLabel,rangeFor,shiftDate,validDate} from '../data/periods';
import {Action,Donut,Glyph,Label,Sheet,TextAction,colors,ui} from '../components/UI';
import {Field} from '../components/MovementForm';
import {AccountForm,CategoryBadge} from '../components/Management';
import {OutlineIcon} from '../components/OutlineIcon';
import {AppDrawer} from '../components/AppNavigation';
import {useTheme} from '../components/Theme';
import {CategoryGoal,goalProgress,readGoals} from '../data/goals';
import {BudgetProgress} from '../components/BudgetProgress';
import {Target} from 'lucide-react-native';

type Panel = 'accounts'|'date'|'accountForm'|null;
type Data = Awaited<ReturnType<typeof readData>>;
const empty:Data={accounts:[],categories:[],movements:[],hideBalance:false,selectedAccount:1,profileName:'Mi perfil'};

export default function Home() {
  useTheme();
  const db=useSQLiteContext(), {width}=useWindowDimensions(), insets=useSafeAreaInsets();
  const [data,setData]=useState<Data>(empty);
  const [goals,setGoals]=useState<CategoryGoal[]>([]);
  const [loadError,setLoadError]=useState('');
  const [accountId,setAccountId]=useState<number|null>(1);
  const [draftAccount,setDraftAccount]=useState<number|null>(1);
  const [draftHide,setDraftHide]=useState(false);
  const [kind,setKind]=useState<'expense'|'income'>('expense');
  const [period,setPeriod]=useState<Period>('Día');
  const [date,setDate]=useState(localDate());
  const [custom,setCustom]=useState<[string,string]>([localDate(),localDate()]);
  const [dateDraft,setDateDraft]=useState(localDate());
  const [endDraft,setEndDraft]=useState(localDate());
  const [dateError,setDateError]=useState('');
  const [panel,setPanel]=useState<Panel>(null);
  const [drawer,setDrawer]=useState(false);
  const [editAccount,setEditAccount]=useState<Account|undefined>();
  const refresh=useCallback(async()=>{
    try {const next=await readData(db);setData(next);setAccountId(next.selectedAccount);setLoadError('');
      setGoals(await readGoals(db));}
    catch {setLoadError('No se pudieron leer los datos locales.');}
  },[db]);
  useEffect(()=>{let active=true;void (async()=>{
    try {const initial=await readData(db);if(active){setData(initial);setAccountId(initial.selectedAccount);}}
    catch {if(active)setLoadError('No se pudieron leer los datos locales.');}
  })();return ()=>{active=false;};},[db]);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  const selected=data.accounts.find(a=>a.id===accountId);
  const [start,end]=rangeFor(date,period,custom);
  const inAccount=useCallback((m:Movement)=>accountId===null || m.account_id===accountId || (m.kind==='transfer' && m.incoming_id===accountId),[accountId]);
  const filtered=useMemo(()=>data.movements.filter(m=>m.kind===kind && inAccount(m) && m.occurred.slice(0,10)>=start && m.occurred.slice(0,10)<=end),[data.movements,kind,inAccount,start,end]);
  const groups=useMemo(()=>{
    const sums=new Map<number,number>();
    for(const m of filtered) if(m.category_id!==null) sums.set(m.category_id,(sums.get(m.category_id)??0)+m.default_amount);
    return data.categories.filter(c=>sums.has(c.id)).map(c=>({...c,amount:sums.get(c.id)!})).sort((a,b)=>b.amount-a.amount);
  },[filtered,data.categories]);
  const total=groups.reduce((s,g)=>s+g.amount,0);
  const progress=useMemo(()=>goalProgress(goals,data.movements),[goals,data.movements]);
  const nioTotal=data.accounts.filter(a=>a.currency==='NIO').reduce((n,a)=>n+balance(a,data.movements),0);
  const usdTotal=data.accounts.filter(a=>a.currency==='USD').reduce((n,a)=>n+balance(a,data.movements),0);
  const shownBalance=selected?money(balance(selected,data.movements),selected.currency):money(nioTotal);
  const chartSize=Math.min((width-32)*.67,340);
  function openAccounts() {setDraftAccount(accountId);setDraftHide(data.hideBalance);setPanel('accounts');}
  function openForm(k:Kind, m?:Movement) {
    setPanel(null);
    router.push({pathname:'/transaction',params:{kind:k,...(m?{id:String(m.id)}:{})}});
  }
  function openHistory(category:number|null=null, limited=false, k:Kind|null=null) {
    router.push({pathname:'/history',params:{account:accountId===null?'total':String(accountId),
      ...(category===null?{}:{category:String(category)}),...(k?{kind:k}:{}),...(limited?{start,end}:{})}});
  }
  function openDate() {setDateDraft(period==='Período'?custom[0]:date);setEndDraft(custom[1]);setDateError('');setPanel('date');}
  function selectPeriod(p:Period) {setPeriod(p);if(p==='Período') {setDateDraft(custom[0]);setEndDraft(custom[1]);setDateError('');setPanel('date');}}
  async function saveAccountSelection() {
    try {
      await db.withTransactionAsync(async()=>{
        await db.runAsync("INSERT OR REPLACE INTO settings(key,value) VALUES ('hide_balance',?)",draftHide?'1':'0');
        await db.runAsync("INSERT OR REPLACE INTO settings(key,value) VALUES ('selected_account',?)",draftAccount===null?'total':String(draftAccount));
      });
      setAccountId(draftAccount);await refresh();setPanel(null);
    } catch {setLoadError('No se pudo guardar la preferencia.');}
  }
  function applyDate() {
    if(!validDate(dateDraft) || (period==='Período' && (!validDate(endDraft)||endDraft<dateDraft))) {
      setDateError('Ingresa fechas válidas en formato AAAA-MM-DD.');return;
    }
    setDate(dateDraft);if(period==='Período') setCustom([dateDraft,endDraft]);setPanel(null);
  }
  return <View style={{flex:1,backgroundColor:colors.bg,paddingTop:insets.top,paddingBottom:insets.bottom}}>
    <View style={{position:'absolute',top:0,left:0,right:0,height:insets.top+127,backgroundColor:colors.header,borderBottomLeftRadius:32,borderBottomRightRadius:32}} />
    <ScrollView contentContainerStyle={{paddingBottom:24}} showsVerticalScrollIndicator={false}>
      <View style={{paddingHorizontal:18,paddingTop:4,paddingBottom:8}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <Action label="Abrir menú" onPress={()=>setDrawer(true)} style={{padding:4}}><Glyph name="menu" size={19}/></Action>
          <Action onPress={openAccounts} style={{flexDirection:'row',alignItems:'center',gap:6}}>
            <Glyph name="wallet" size={22}/><Label style={{fontSize:18,fontWeight:'700',color:colors.text}}>{selected?.name??(accountId===null?'Total':'Billetera')}</Label>
            <Glyph name="down" size={14}/>
          </Action>
          <Action onPress={()=>openHistory()} style={{padding:4}}><Glyph name="receipt" size={21}/></Action>
        </View>
        <View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:6,marginTop:2}}>
          <Label style={{fontSize:30,fontWeight:'700',color:colors.text}}>{data.hideBalance?'••••':shownBalance}</Label>
          {selected && <Action onPress={()=>{setEditAccount(selected);setPanel('accountForm');}} style={{padding:2}}><Glyph name="edit" size={19} color="#91a99b"/></Action>}
        </View>
        {accountId===null && usdTotal!==0 && !data.hideBalance && <Label style={{textAlign:'center',color:colors.muted}}>{money(usdTotal,'USD')}</Label>}
        <View style={{flexDirection:'row',marginTop:3}}>
          {(['expense','income'] as const).map(k=><Action key={k} onPress={()=>setKind(k)} style={{flex:1,alignItems:'center',paddingVertical:3}}>
            <View style={{borderBottomWidth:3,borderBottomColor:kind===k?colors.text:'transparent',paddingHorizontal:10,paddingBottom:4}}>
              <Label style={{fontSize:17,fontWeight:'700',color:kind===k?colors.text:colors.muted}}>{k==='expense'?'GASTOS':'INGRESOS'}</Label>
            </View>
          </Action>)}
        </View>
      </View>
      <View style={{marginHorizontal:16,backgroundColor:colors.card,borderRadius:24,borderWidth:1,borderColor:colors.line,paddingHorizontal:16,paddingTop:14,paddingBottom:14}}>
        <View style={{flexDirection:'row',justifyContent:'space-around'}}>
          {periods.map(p=><Action key={p} onPress={()=>selectPeriod(p)} style={{alignItems:'center',paddingVertical:5}}>
            <Label style={{fontSize:width<370?14:16,fontWeight:'700',color:period===p?colors.accent:colors.muted}}>{p}</Label>
            <View style={{height:3,backgroundColor:period===p?colors.accent:'transparent',marginTop:5,width:'100%'}} />
          </Action>)}
        </View>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:17,marginBottom:12}}>
          <Action disabled={period==='Período'} onPress={()=>setDate(shiftDate(date,period,-1))} style={{padding:4}}>
            <Glyph name="left" size={31} color={colors.muted}/></Action>
          <Action onPress={openDate} style={{flex:1,alignItems:'center'}}>
            <Label style={{fontSize:18,fontWeight:'700',textDecorationLine:'underline',textAlign:'center'}}>{periodLabel(date,period,custom)}</Label>
          </Action>
          <Action disabled={period==='Período'||rangeFor(shiftDate(date,period,1),period,custom)[0]>localDate()}
            onPress={()=>setDate(shiftDate(date,period,1))} style={{padding:4}}>
            <View style={{opacity:rangeFor(shiftDate(date,period,1),period,custom)[0]>localDate()?0:1}}><Glyph name="right" size={31} color={colors.muted}/></View>
          </Action>
        </View>
        <View style={{alignItems:'center',justifyContent:'center',paddingVertical:9}}>
          <Donut size={chartSize} slices={groups.map(g=>({color:g.color,amount:g.amount}))}
            center={total?money(total):period==='Día' && date===localDate()?(kind==='expense'?'Sin gastos hoy':'Sin ingresos hoy'):(kind==='expense'?'Sin gastos en este período':'Sin ingresos en este período')}/>
          <Action onPress={()=>openForm(kind)} style={{position:'absolute',right:0,bottom:12,width:52,height:52,borderRadius:26,backgroundColor:colors.yellow,alignItems:'center',justifyContent:'center'}}>
            <Glyph name="plus" size={31} color="#151800"/>
          </Action>
        </View>
      </View>
      {progress.length>0 && <View style={{marginHorizontal:16,marginTop:16,backgroundColor:colors.card,borderRadius:20,padding:14,gap:10}}>
        <Action onPress={()=>router.push('/budgets')} style={{flexDirection:'row',alignItems:'center',gap:9}}>
          <Target size={21} color={colors.accent}/><Label style={{flex:1,fontSize:19}}>Metas</Label>
          <Glyph name="right" size={20} color={colors.muted}/>
        </Action>
        {progress.map(goal=>{
          const c=data.categories.find(category=>category.id===goal.category_id);
          return c?<View key={c.id} style={{gap:5}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:8}}><CategoryBadge category={c} size={26}/>
              <Label style={{flex:1}}>{c.name}</Label><Label style={{fontSize:12,color:colors.muted}}>{goal.period==='week'?'Semanal':'Mensual'}</Label></View>
            <BudgetProgress spent={goal.spent} limit={goal.amount} color={c.color}/>
          </View>:null;
        })}
      </View>}
      {groups.map(g=><Action key={g.id} onPress={()=>openHistory(g.id,true,kind)}
        style={{marginHorizontal:16,marginTop:8,backgroundColor:colors.card,borderRadius:14,borderLeftWidth:4,borderLeftColor:g.color,padding:10,minHeight:56,flexDirection:'row',alignItems:'center',gap:9}}>
        <CategoryBadge category={g}/>
        <Label style={{flex:1,fontSize:17,fontWeight:'700'}}>{g.name}</Label>
        <Label style={{color:colors.muted,fontSize:15}}>{Math.round(g.amount/total*100)}%</Label>
        <Label style={{fontSize:17,fontWeight:'700',minWidth:75,textAlign:'right'}}>{money(g.amount)}</Label>
      </Action>)}
      {!!loadError && <Label style={{color:'#ff9990',margin:16}}>{loadError}</Label>}
    </ScrollView>

    {panel==='accounts' && <Sheet visible title="Seleccionar cuenta" onClose={()=>setPanel(null)}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:12}}>
        <Label style={{flex:1}}>Ocultar saldo en inicio</Label><Switch value={draftHide} onValueChange={setDraftHide} trackColor={{true:colors.accent}} />
      </View>
      {[null,...data.accounts].map(a=><Action key={a?.id??'total'} onPress={()=>setDraftAccount(a?.id??null)}
        style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10}}>
        <View style={{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:draftAccount===(a?.id??null)?colors.accent:colors.muted,alignItems:'center',justifyContent:'center'}}>
          {draftAccount===(a?.id??null) && <View style={{width:12,height:12,borderRadius:6,backgroundColor:colors.accent}} />}
        </View>
        <View style={{width:38,height:38,borderRadius:19,backgroundColor:a?.color??'#67a58e',alignItems:'center',justifyContent:'center'}}>
          {a?.name==='Banpro'?<OutlineIcon icon="bank" size={23}/>:a?.name==='Lafice'?<OutlineIcon icon="card" size={23}/>:<Glyph name="wallet" size={22} color="#fff"/>}
        </View>
        <View><Label style={{fontSize:21,fontWeight:'700'}}>{a?.name??'Total'}</Label>
          <Label style={{color:colors.muted}}>{a?money(balance(a,data.movements),a.currency):money(nioTotal)+(usdTotal?' · '+money(usdTotal,'USD'):'')}</Label></View>
      </Action>)}
      <TextAction title="Gestionar cuentas" onPress={()=>{setPanel(null);router.push('/accounts');}}/>
      <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={()=>setPanel(null)}/><TextAction title="Seleccionar" onPress={saveAccountSelection}/></View>
    </Sheet>}
    <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>
    {panel==='accountForm' && <AccountForm db={db} initial={editAccount} movements={data.movements} onDone={refresh} onClose={()=>setPanel(null)}/>}
    {panel==='date' && <Sheet visible title={period==='Período'?'Elegir período':'Elegir fecha'} onClose={()=>setPanel(null)}>
      <Field label={period==='Período'?'Desde (AAAA-MM-DD)':'Fecha (AAAA-MM-DD)'} value={dateDraft} onChange={setDateDraft}/>
      {period==='Período' && <Field label="Hasta (AAAA-MM-DD)" value={endDraft} onChange={setEndDraft}/>}
      {!!dateError && <Label style={{color:'#ff9990'}}>{dateError}</Label>}
      <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={()=>setPanel(null)}/><TextAction title="Aplicar" onPress={applyDate}/></View>
    </Sheet>}
  </View>;
}

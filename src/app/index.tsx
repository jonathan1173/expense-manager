import {useCallback,useEffect,useMemo,useState} from 'react';
import {Alert,ScrollView,Switch,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useSQLiteContext} from 'expo-sqlite';
import {Account,Kind,Movement,MovementInput,balance,localDate,money,readData,saveMovement} from '../data/database';
import {Period,periods,periodLabel,rangeFor,shiftDate,validDate} from '../data/periods';
import {Action,Donut,Glyph,Label,Sheet,TextAction,colors,ui} from '../components/UI';
import {Field,MovementForm} from '../components/MovementForm';
import {AccountForm,CategoryBadge,CategoryForm} from '../components/Management';
import {OutlineIcon} from '../components/OutlineIcon';

type Panel = 'accounts'|'menu'|'form'|'history'|'date'|'accountForm'|'categoryForm'|null;
type Data = Awaited<ReturnType<typeof readData>>;
const empty:Data={accounts:[],categories:[],movements:[],hideBalance:false,selectedAccount:1};

export default function Home() {
  const db=useSQLiteContext(), {width}=useWindowDimensions(), insets=useSafeAreaInsets();
  const [data,setData]=useState<Data>(empty);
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
  const [formKind,setFormKind]=useState<Kind>('expense');
  const [editing,setEditing]=useState<Movement|undefined>();
  const [editAccount,setEditAccount]=useState<Account|undefined>();
  const [historyCategory,setHistoryCategory]=useState<number|null>(null);
  const [historyRange,setHistoryRange]=useState(false);
  const [historyKind,setHistoryKind]=useState<Kind|null>(null);
  const refresh=useCallback(async()=>{
    try {setData(await readData(db));setLoadError('');}
    catch {setLoadError('No se pudieron leer los datos locales.');}
  },[db]);
  useEffect(()=>{let active=true;void (async()=>{
    try {const initial=await readData(db);if(active){setData(initial);setAccountId(initial.selectedAccount);}}
    catch {if(active)setLoadError('No se pudieron leer los datos locales.');}
  })();return ()=>{active=false;};},[db]);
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
  const nioTotal=data.accounts.filter(a=>a.currency==='NIO').reduce((n,a)=>n+balance(a,data.movements),0);
  const usdTotal=data.accounts.filter(a=>a.currency==='USD').reduce((n,a)=>n+balance(a,data.movements),0);
  const shownBalance=selected?money(balance(selected,data.movements),selected.currency):money(nioTotal);
  const chartSize=Math.min((width-32)*.67,340);
  function openAccounts() {setDraftAccount(accountId);setDraftHide(data.hideBalance);setPanel('accounts');}
  function openForm(k:Kind, m?:Movement) {setFormKind(k);setEditing(m);setPanel('form');}
  function openHistory(category:number|null=null, limited=false, k:Kind|null=null) {
    setHistoryCategory(category);setHistoryRange(limited);setHistoryKind(k);setPanel('history');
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
  async function persist(m:MovementInput,id?:number) {await saveMovement(db,m,id);await refresh();}
  function remove(m:Movement) {
    Alert.alert('Eliminar movimiento','Esta acción elimina el registro de la base de datos.',[
      {text:'Cancelar',style:'cancel'},
      {text:'Eliminar',style:'destructive',onPress:()=>{void (async()=>{
        try {await db.runAsync('DELETE FROM movements WHERE id=?',m.id);await refresh();}
        catch {setLoadError('No se pudo eliminar el movimiento.');}
      })();}},
    ]);
  }
  function applyDate() {
    if(!validDate(dateDraft) || (period==='Período' && (!validDate(endDraft)||endDraft<dateDraft))) {
      setDateError('Ingresa fechas válidas en formato AAAA-MM-DD.');return;
    }
    setDate(dateDraft);if(period==='Período') setCustom([dateDraft,endDraft]);setPanel(null);
  }
  const history=data.movements.filter(m=>inAccount(m) &&
    (historyCategory===null||m.category_id===historyCategory) &&
    (!historyKind||m.kind===historyKind) &&
    (!historyRange||(m.occurred.slice(0,10)>=start&&m.occurred.slice(0,10)<=end)));
  return <View style={{flex:1,backgroundColor:colors.bg,paddingTop:insets.top,paddingBottom:insets.bottom}}>
    <View style={{position:'absolute',top:0,left:0,right:0,height:insets.top+127,backgroundColor:colors.header,borderBottomLeftRadius:32,borderBottomRightRadius:32}} />
    <ScrollView contentContainerStyle={{paddingBottom:24}} showsVerticalScrollIndicator={false}>
      <View style={{paddingHorizontal:18,paddingTop:4,paddingBottom:8}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <Action onPress={()=>setPanel('menu')} style={{padding:4}}><Glyph name="menu" size={19}/></Action>
          <Action onPress={openAccounts} style={{flexDirection:'row',alignItems:'center',gap:6}}>
            <Glyph name="wallet" size={22}/><Label style={{fontSize:18,fontWeight:'700',color:'#fafbf5'}}>{selected?.name??(accountId===null?'Total':'Billetera')}</Label>
            <Glyph name="down" size={14}/>
          </Action>
          <Action onPress={()=>openHistory()} style={{padding:4}}><Glyph name="receipt" size={21}/></Action>
        </View>
        <View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:6,marginTop:2}}>
          <Label style={{fontSize:26,fontWeight:'700',color:'#fafbf5'}}>{data.hideBalance?'••••':shownBalance}</Label>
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
      <View style={{marginHorizontal:16,backgroundColor:colors.card,borderRadius:20,paddingHorizontal:12,paddingTop:14,paddingBottom:14}}>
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
      {groups.map(g=><Action key={g.id} onPress={()=>openHistory(g.id,true,kind)}
        style={{marginHorizontal:16,marginTop:8,backgroundColor:colors.card,borderRadius:11,padding:10,minHeight:56,flexDirection:'row',alignItems:'center',gap:9}}>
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
      <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={()=>setPanel(null)}/><TextAction title="Seleccionar" onPress={saveAccountSelection}/></View>
    </Sheet>}
    {panel==='menu' && <Sheet visible title="Menú" onClose={()=>setPanel(null)}>
      {[
        ['Movimientos',()=>openHistory()],['Nuevo gasto',()=>openForm('expense')],
        ['Nuevo ingreso',()=>openForm('income')],['Transferencia',()=>openForm('transfer')],
        ['Nueva cuenta',()=>{setEditAccount(undefined);setPanel('accountForm');}],
        ['Editar cuentas',openAccounts],['Nueva categoría',()=>setPanel('categoryForm')],
      ].map(([title,fn])=><Action key={title as string} onPress={fn as ()=>void} style={{backgroundColor:colors.card,padding:14,borderRadius:9,marginBottom:7}}>
        <Label>{title as string}</Label></Action>)}
      {data.accounts.map(a=><Action key={a.id} onPress={()=>{setEditAccount(a);setPanel('accountForm');}} style={{padding:10}}>
        <Label style={{color:colors.accent}}>Editar cuenta · {a.name}</Label></Action>)}
    </Sheet>}
    {panel==='form' && <MovementForm key={editing?.id??formKind} initial={editing} kind={formKind} accounts={data.accounts}
      categories={data.categories} accountId={accountId} onClose={()=>setPanel(null)} onSave={persist}/>}
    {panel==='accountForm' && <AccountForm db={db} initial={editAccount} movements={data.movements} onDone={refresh} onClose={()=>setPanel(null)}/>}
    {panel==='categoryForm' && <CategoryForm db={db} onDone={refresh} onClose={()=>setPanel(null)}/>}
    {panel==='date' && <Sheet visible title={period==='Período'?'Elegir período':'Elegir fecha'} onClose={()=>setPanel(null)}>
      <Field label={period==='Período'?'Desde (AAAA-MM-DD)':'Fecha (AAAA-MM-DD)'} value={dateDraft} onChange={setDateDraft}/>
      {period==='Período' && <Field label="Hasta (AAAA-MM-DD)" value={endDraft} onChange={setEndDraft}/>}
      {!!dateError && <Label style={{color:'#ff9990'}}>{dateError}</Label>}
      <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={()=>setPanel(null)}/><TextAction title="Aplicar" onPress={applyDate}/></View>
    </Sheet>}
    {panel==='history' && <Sheet visible title="Movimientos" onClose={()=>setPanel(null)}>
      {!history.length && <Label style={{color:colors.muted,paddingVertical:16}}>No hay movimientos para esta selección.</Label>}
      {history.map(m=>{
        const cat=data.categories.find(c=>c.id===m.category_id);
        const acc=data.accounts.find(a=>a.id===m.account_id);
        const incoming=data.accounts.find(a=>a.id===m.incoming_id);
        return <View key={m.id} style={{backgroundColor:colors.card,borderRadius:10,padding:12,marginBottom:8}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
            {cat && <CategoryBadge category={cat}/>}
            <View style={{flex:1}}><Label style={{fontWeight:'700'}}>{cat?.name??'Transferencia'}</Label>
              <Label style={{fontSize:12,color:colors.muted}}>{m.occurred.slice(0,10)} · {m.occurred.slice(11,16)} · {acc?.name}{incoming?' → '+incoming.name:''}</Label></View>
            <Label>{m.kind==='income'?'+':'−'}{money(m.account_amount,acc?.currency)}</Label>
          </View>
          {!!m.comment && <Label style={{fontSize:13,color:colors.muted,marginTop:6}}>{m.comment}</Label>}
          {!!m.tags && <Label style={{fontSize:13,color:colors.muted}}>{m.tags}</Label>}
          <View style={{flexDirection:'row',justifyContent:'flex-end'}}><TextAction title="Editar" onPress={()=>openForm(m.kind,m)}/>
            <TextAction title="Eliminar" onPress={()=>remove(m)}/></View>
        </View>;
      })}
      <TextAction title="Nuevo movimiento" onPress={()=>openForm(kind)}/>
    </Sheet>}
  </View>;
}

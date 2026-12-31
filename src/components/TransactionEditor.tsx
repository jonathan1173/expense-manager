import {useState} from 'react';
import {Image,KeyboardAvoidingView,Platform,ScrollView,TextInput,View,useWindowDimensions} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Account,Category,Currency,Kind,Movement,MovementInput,cents,localDate,localTime} from '../data/database';
import {shiftDate,validDate} from '../data/periods';
import {Action,Glyph,Label,colors} from './UI';
import {Choice,Field} from './MovementForm';
import {CategoryBadge} from './Management';
import {ArrowLeft,Calculator,CalendarDays} from 'lucide-react-native';

const preferred={
  expense:['Compras','Ocio','Transporte','Alimentación','Ropa','Educación','Comunicación'],
  income:['Regalo','Ahorro','Préstamo','Negocio','Cobro','Otros'],
};
function Section({children}: {children:string}) {
  return <Label style={{color:colors.muted,fontSize:16,fontWeight:'700',marginBottom:7}}>{children}</Label>;
}
export function TransactionEditor({kind:initialKind,initial,initialPhotos,accounts,categories,accountId,lastDate,onClose,onSave}: {
  kind:Kind;initial?:Movement;initialPhotos:string[];accounts:Account[];categories:Category[];accountId:number|null;
  lastDate?:string;onClose:()=>void;onSave:(m:MovementInput,photos:string[],id?:number)=>Promise<void>;
}) {
  const {width}=useWindowDimensions(), insets=useSafeAreaInsets();
  const [kind,setKind]=useState<Kind>(initial?.kind??initialKind);
  const [account,setAccount]=useState(initial?.account_id??accountId??accounts[0]?.id);
  const [incoming,setIncoming]=useState<number|null>(initial?.incoming_id??null);
  const [category,setCategory]=useState<number|null>(initial?.category_id??null);
  const [date,setDate]=useState(initial?.occurred.slice(0,10)??localDate());
  const [time,setTime]=useState(initial?.occurred.slice(11,16)??localTime());
  const [currency,setCurrency]=useState<Currency>(initial?.transaction_currency??accounts.find(a=>a.id===account)?.currency??'NIO');
  const [amount,setAmount]=useState(initial?String(initial.transaction_amount/100):'');
  const [accountAmount,setAccountAmount]=useState(initial?String(initial.account_amount/100):'');
  const [defaultAmount,setDefaultAmount]=useState(initial?String(initial.default_amount/100):'');
  const [incomingAmount,setIncomingAmount]=useState(initial?.incoming_amount?String(initial.incoming_amount/100):'');
  const [tags,setTags]=useState(initial?.tags??'');
  const [comment,setComment]=useState(initial?.comment??'');
  const [photos,setPhotos]=useState(initialPhotos);
  const [expanded,setExpanded]=useState<'account'|'categories'|'date'|'tags'|'calculator'|null>(null);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [calcOp,setCalcOp]=useState<null|{value:number;op:string}>(null);
  const source=accounts.find(a=>a.id===account), dest=accounts.find(a=>a.id===incoming);
  const txCurrency=kind==='transfer'?(source?.currency??'NIO'):currency;
  const sourceValue=source?.currency===txCurrency?cents(amount):cents(accountAmount);
  const defaultValue=txCurrency==='NIO'?cents(amount):source?.currency==='NIO'?sourceValue:cents(defaultAmount);
  const destValue=dest?.currency===source?.currency?sourceValue:cents(incomingAmount);
  const list=kind==='transfer'?[]:categories.filter(c=>c.kind===kind).sort((a,b)=>{
    const order=preferred[kind];
    const ia=order.indexOf(a.name), ib=order.indexOf(b.name);
    return (ia<0?999:ia)-(ib<0?999:ib)||a.id-b.id;
  });
  const limit=kind==='income'?6:7;
  const visible=expanded==='categories'?list:list.slice(0,limit);
  const toggle=(p:NonNullable<typeof expanded>)=>setExpanded(old=>old===p?null:p);
  function changeKind(k:Kind) {setKind(k);setCategory(null);setExpanded(null);setError('');}
  async function addPhoto() {
    try {
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],base64:true,quality:0.55});
      if(result.canceled) return;
      const asset=result.assets[0];
      const uri=asset.base64?`data:${Platform.OS==='web'?(asset.mimeType??'image/jpeg'):'image/jpeg'};base64,${asset.base64}`:asset.uri;
      if(!uri.startsWith('data:image/') || uri.length>6_000_000) {
        setError('La foto es demasiado grande o no se pudo leer. Elige una imagen más pequeña.');return;
      }
      setPhotos(old=>old.length<3?[...old,uri]:old);setError('');
    } catch {setError('No se pudo abrir la galería.');}
  }
  function calculate(key:string) {
    const n=Number(amount.replace(',','.'))||0;
    if(key==='C') {setAmount('');setCalcOp(null);return;}
    if(['+','−','×','÷','='].includes(key)) {
      let result=n;
      if(calcOp) {
        const a=calcOp.value;
        result=calcOp.op==='+'?a+n:calcOp.op==='−'?a-n:calcOp.op==='×'?a*n:n===0?NaN:a/n;
      }
      if(!Number.isFinite(result)||result<0) {setError('El cálculo no produce un importe válido.');setCalcOp(null);return;}
      setAmount(String(Math.round(result*100)/100));setCalcOp(key==='='?null:{value:result,op:key});return;
    }
    setAmount(old=>(calcOp?'':old)+key);setCalcOp(null);
  }
  async function submit() {
    if(!source || !validDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {setError('Revisa la cuenta, la fecha y la hora.');return;}
    if(kind==='transfer'?!dest||dest.id===source.id:!categories.some(c=>c.id===category&&c.kind===kind)) {
      setError(kind==='transfer'?'Selecciona otra cuenta de destino.':'Selecciona una categoría.');return;
    }
    if(![cents(amount),sourceValue,defaultValue,...(kind==='transfer'?[destValue]:[])].every(n=>Number.isSafeInteger(n)&&n>0)) {
      setError('Ingresa importes positivos válidos, con hasta dos decimales.');return;
    }
    setBusy(true);setError('');
    try {
      await onSave({kind,account_id:source.id,incoming_id:kind==='transfer'?dest!.id:null,
        category_id:kind==='transfer'?null:category,occurred:date+'T'+time+':00',
        account_amount:sourceValue,incoming_amount:kind==='transfer'?destValue:null,default_amount:defaultValue,
        transaction_amount:cents(amount),transaction_currency:txCurrency,tags:tags.trim(),comment:comment.trim()},photos,initial?.id);
    } catch {setError('No se pudo guardar el movimiento.');} finally {setBusy(false);}
  }
  const yesterday=shiftDate(localDate(),'Día',-1);
  const last=lastDate && lastDate!==localDate() && lastDate!==yesterday?lastDate:shiftDate(localDate(),'Día',-2);
  const formWidth=Math.min(width,480);
  const canSubmit=!!source && validDate(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) &&
    (kind==='transfer'?!!dest && dest.id!==source.id:categories.some(c=>c.id===category && c.kind===kind)) &&
    [cents(amount),sourceValue,defaultValue,...(kind==='transfer'?[destValue]:[])].every(n=>Number.isSafeInteger(n)&&n>0);
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:colors.bg}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={{flex:1,width:'100%',maxWidth:480,alignSelf:'center'}}>
    <View style={{backgroundColor:colors.header,paddingTop:insets.top+5,borderBottomLeftRadius:35,borderBottomRightRadius:35}}>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:18,gap:28,paddingBottom:13}}>
        <Action label="Volver" onPress={onClose} style={{padding:5}}><ArrowLeft size={24} color={colors.text}/></Action>
        <Label style={{fontSize:20,fontWeight:'700',color:colors.text}}>{initial?'Editar movimiento':'Agregar movimiento'}</Label>
      </View>
      <View style={{flexDirection:'row',paddingHorizontal:16}}>
        {(['expense','income',...(kind==='transfer'?['transfer' as const]:[])] as Kind[]).map(k=>
          <Action key={k} onPress={()=>changeKind(k)} style={{flex:1,alignItems:'center',paddingVertical:7}}>
            <View style={{borderBottomWidth:3,borderBottomColor:kind===k?colors.text:'transparent',paddingHorizontal:9,paddingBottom:4}}>
              <Label style={{fontSize:16,fontWeight:'700',color:kind===k?colors.text:colors.muted}}>{k==='expense'?'GASTOS':k==='income'?'INGRESOS':'TRANSFERIR'}</Label>
            </View>
          </Action>)}
      </View>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:20}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,marginVertical:22}}>
        <TextInput accessibilityLabel="Importe" value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor="#777963" keyboardType="decimal-pad"
          style={{color:colors.text,fontSize:30,fontWeight:'700',textAlign:'center',width:'40%',borderBottomWidth:2,borderColor:'#686b52',paddingVertical:4}}/>
        <Action disabled={kind==='transfer'} onPress={()=>{setCurrency(c=>c==='NIO'?'USD':'NIO');setAmount('');}} style={{padding:7}}>
          <Label style={{fontSize:25,color:colors.accent,fontWeight:'700'}}>{txCurrency}</Label></Action>
        <Action label="Calculadora" onPress={()=>toggle('calculator')} style={{padding:7}}><Calculator size={23} color={colors.muted}/></Action>
      </View>
      {expanded==='calculator' && <View style={{flexDirection:'row',flexWrap:'wrap',gap:5,marginBottom:16}}>
        {['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','C','+','='].map(key=>
          <Action key={key} onPress={()=>calculate(key)} style={{width:'23%',backgroundColor:colors.card,alignItems:'center',padding:9,borderRadius:6}}>
            <Label>{key}</Label></Action>)}
      </View>}
      <View style={{marginBottom:18}}>
        <Section>{kind==='transfer'?'Cuenta de origen':'Cuenta'}</Section>
        <Action onPress={()=>toggle('account')}><Label style={{fontSize:18,color:colors.accent,fontWeight:'700'}}>{source?.name??'Seleccionar'}</Label></Action>
        {expanded==='account' && <Choice items={accounts} selected={account??null} onSelect={id=>{
          setAccount(id);setCurrency(accounts.find(a=>a.id===id)!.currency);if(id===incoming)setIncoming(null);setExpanded(null);
        }}/>}
      </View>
      {kind==='transfer'?<View style={{marginBottom:16}}><Section>Cuenta de destino</Section>
        <Choice items={accounts.filter(a=>a.id!==account)} selected={incoming} onSelect={setIncoming}/></View>:
        <View style={{marginBottom:17}}><Section>Categorías</Section>
          <View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-4,marginTop:12}}>
            {visible.map(c=><Action key={c.id} onPress={()=>{setCategory(c.id);setError('');}}
              style={{width:'25%',alignItems:'center',paddingVertical:7,paddingHorizontal:2}}>
              <View style={{borderWidth:2,borderColor:category===c.id?colors.accent:'transparent',borderRadius:40,padding:2}}>
                <CategoryBadge category={c} size={Math.min((formWidth-32)/4*.72,64)}/>
              </View>
              <Label style={{fontSize:13,textAlign:'center',fontWeight:'700',marginTop:2}}>{c.name}</Label>
            </Action>)}
            {list.length>limit && <Action onPress={()=>toggle('categories')} style={{width:'25%',alignItems:'center',justifyContent:'center',paddingVertical:7}}>
              <View style={{width:Math.min((formWidth-32)/4*.53,46),height:Math.min((formWidth-32)/4*.53,46),borderRadius:30,backgroundColor:'#778b85',justifyContent:'center',alignItems:'center'}}>
                <Label style={{fontSize:20,color:'#fff'}}>•••</Label></View>
              <Label style={{fontSize:13,marginTop:4}}>{expanded==='categories'?'Menos':'Más'}</Label>
            </Action>}
          </View>
        </View>}
      {source?.currency!==txCurrency && <Field label={`Importe en cuenta (${source?.currency})`} value={accountAmount} onChange={setAccountAmount} numeric/>}
      {txCurrency!=='NIO' && source?.currency!=='NIO' && <Field label="Equivalente en C$" value={defaultAmount} onChange={setDefaultAmount} numeric/>}
      {kind==='transfer' && dest && dest.currency!==source?.currency && <Field label={`Importe recibido (${dest.currency})`} value={incomingAmount} onChange={setIncomingAmount} numeric/>}
      <View style={{flexDirection:'row',alignItems:'center',gap:5,marginVertical:8}}>
        {[[localDate(),'Hoy'],[yesterday,'Ayer'],[last,'Última']].map(([d,label])=>
          <Action key={label} onPress={()=>{setDate(d);setExpanded(null);}} style={{flex:1,alignItems:'center',paddingVertical:6,borderRadius:5,backgroundColor:date===d?colors.accent:'transparent'}}>
            <Label style={{fontSize:15,fontWeight:'700'}}>{Number(d.slice(5,7))}/{Number(d.slice(8,10))}</Label>
            <Label style={{fontSize:13,color:date===d?colors.text:colors.muted}}>{label}</Label>
          </Action>)}
        <Action label="Elegir fecha" onPress={()=>toggle('date')} style={{padding:8}}><CalendarDays size={24} color={colors.accent}/></Action>
      </View>
      {expanded==='date' && <View><Field label="Fecha (AAAA-MM-DD)" value={date} onChange={setDate}/>
        <Field label="Hora (HH:MM)" value={time} onChange={setTime}/></View>}
      <View style={{marginTop:14,marginBottom:17}}><Section>Etiquetas</Section>
        {expanded==='tags' || !!tags?<TextInput value={tags} onChangeText={setTags} placeholder="Ej. trabajo, casa" placeholderTextColor="#777963"
          style={{color:colors.text,borderBottomWidth:1,borderColor:colors.line,paddingVertical:7}}/>:
          <Action onPress={()=>toggle('tags')} style={{borderWidth:1,borderColor:colors.accent,borderRadius:8,padding:8,alignSelf:'flex-start'}}>
            <Label style={{color:colors.accent}}>＋ Añadir etiqueta</Label></Action>}
      </View>
      <Section>Comentario</Section>
      <TextInput value={comment} onChangeText={setComment} placeholder="Comentario" placeholderTextColor="#777963" multiline
        style={{color:colors.text,fontSize:16,borderBottomWidth:2,borderColor:'#686b52',paddingVertical:5,marginBottom:18}}/>
      <Section>Foto</Section>
      <View style={{flexDirection:'row',gap:10}}>
        {[0,1,2].map(i=><View key={i} style={{width:(formWidth-52)/3*.84,aspectRatio:1,backgroundColor:'#778b85',borderRadius:9,overflow:'hidden'}}>
          {photos[i]?<><Image source={{uri:photos[i]}} style={{width:'100%',height:'100%'}}/>
            <Action onPress={()=>setPhotos(old=>old.filter((_,j)=>j!==i))} style={{position:'absolute',right:3,top:3,backgroundColor:colors.bg,borderRadius:12,paddingHorizontal:5}}>
              <Label>×</Label></Action></>:
            <Action disabled={i!==photos.length} onPress={addPhoto} style={{flex:1,alignItems:'center',justifyContent:'center'}}>
              <Glyph name="plus" size={34} color="#fafbf5"/></Action>}
        </View>)}
      </View>
      {!!error && <Label style={{color:'#ff9990',marginTop:12}}>{error}</Label>}
    </ScrollView>
    <View style={{paddingBottom:insets.bottom+10,paddingTop:8,alignItems:'center',backgroundColor:colors.bg}}>
      <Action disabled={busy||!canSubmit} onPress={submit} style={{backgroundColor:colors.yellow,borderRadius:30,width:'62%',alignItems:'center',paddingVertical:13}}>
        <Label style={{color:'#123b30',fontSize:18,fontWeight:'700'}}>{initial?'Guardar':'Agregar'}</Label></Action>
    </View>
    </View>
  </KeyboardAvoidingView>;
}

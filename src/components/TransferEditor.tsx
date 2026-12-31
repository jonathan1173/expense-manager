import {useState} from 'react';
import {KeyboardAvoidingView,Platform,ScrollView,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Account,Movement,MovementInput,cents,localDate,localTime} from '../data/database';
import {validDate} from '../data/periods';
import {Action,Label,colors} from './UI';
import {Field} from './MovementForm';
import {ArrowLeft,Calculator} from 'lucide-react-native';

export function TransferEditor({accounts,initial,photos,onClose,onSave}: {
  accounts:Account[];initial?:Movement;photos:string[];onClose:()=>void;
  onSave:(m:MovementInput,photos:string[],id?:number)=>Promise<void>;
}) {
  const insets=useSafeAreaInsets();
  const [from,setFrom]=useState<number|null>(initial?.account_id??null);
  const [to,setTo]=useState<number|null>(initial?.incoming_id??null);
  const [amount,setAmount]=useState(initial?String(initial.account_amount/100):'');
  const [received,setReceived]=useState(initial?.incoming_amount?String(initial.incoming_amount/100):'');
  const [equivalent,setEquivalent]=useState(initial?String(initial.default_amount/100):'');
  const [date,setDate]=useState(initial?.occurred.slice(0,10)??localDate());
  const [time,setTime]=useState(initial?.occurred.slice(11,16)??localTime());
  const [comment,setComment]=useState(initial?.comment??'');
  const [expanded,setExpanded]=useState<'from'|'to'|'date'|'calculator'|null>(null);
  const [expression,setExpression]=useState('');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const source=accounts.find(a=>a.id===from), dest=accounts.find(a=>a.id===to);
  const value=cents(amount), incoming=source?.currency===dest?.currency?value:cents(received);
  const defaultValue=source?.currency==='NIO'?value:dest?.currency==='NIO'?incoming:cents(equivalent);
  const valid=[value,incoming,defaultValue].every(n=>Number.isSafeInteger(n)&&n>0);
  const ready=!!source && !!dest && source.id!==dest.id && valid && validDate(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const toggle=(p:NonNullable<typeof expanded>)=>setExpanded(old=>old===p?null:p);
  async function save() {
    if(!ready || !source || !dest) return;
    setBusy(true);setError('');
    try {
      await onSave({kind:'transfer',account_id:source.id,incoming_id:dest.id,category_id:null,occurred:date+'T'+time+':00',
        account_amount:value,incoming_amount:incoming,default_amount:defaultValue,transaction_amount:value,
        transaction_currency:source.currency,tags:initial?.tags??'',comment:comment.trim()},photos,initial?.id);
    } catch {setError('No se pudo guardar la transferencia.');} finally {setBusy(false);}
  }
  function calculate() {
    const match=expression.trim().replace(/,/g,'.').match(/^(\d+(?:\.\d+)?)\s*([+\-*/])\s*(\d+(?:\.\d+)?)$/);
    if(!match) {setError('Escribe una operación, por ejemplo 20 + 5.');return;}
    const a=Number(match[1]),b=Number(match[3]),op=match[2];
    const result=op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:a/b;
    if(!Number.isFinite(result)||result<=0) {setError('El resultado debe ser positivo.');return;}
    setAmount(String(Math.round(result*100)/100));setExpanded(null);setError('');
  }
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:colors.bg}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={{width:'100%',maxWidth:480,alignSelf:'center',flex:1}}>
      <View style={{backgroundColor:colors.header,paddingTop:insets.top+8,paddingBottom:13,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:28}}>
        <Action label="Volver" onPress={onClose}><ArrowLeft size={24} color={colors.text}/></Action>
        <Label style={{fontSize:21,fontWeight:'700',color:colors.text}}>{initial?'Editar transferencia':'Crear transferencia'}</Label>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingTop:28}}>
        {(['from','to'] as const).map(side=>{
          const account=side==='from'?source:dest;
          return <View key={side} style={{marginBottom:25}}>
            <Label style={{color:colors.muted,fontSize:16,marginBottom:5}}>{side==='from'?'Transferir desde cuenta':'Transferir a cuenta'}</Label>
            <Action onPress={()=>toggle(side)}><Label style={{color:colors.accent,fontSize:19,fontWeight:'700'}}>{account?.name??'Sin seleccionar'}</Label></Action>
            {expanded===side && accounts.filter(a=>a.id!==(side==='from'?to:from)).map(a=>
              <Action key={a.id} onPress={()=>{if(side==='from')setFrom(a.id);else setTo(a.id);setExpanded(null);}}
                style={{backgroundColor:colors.card,borderRadius:8,padding:10,marginTop:5}}>
                <Label>{a.name} · {a.currency}</Label></Action>)}
          </View>;
        })}
        <View style={{marginBottom:24}}>
          <Label style={{color:colors.muted,fontSize:16,marginBottom:8}}>Importe de transferencia</Label>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            <TextInput accessibilityLabel="Importe" value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor="#777963"
              keyboardType="decimal-pad" style={{width:'37%',fontSize:30,fontWeight:'700',textAlign:'center',color:colors.text,borderBottomWidth:2,borderColor:'#686b52'}}/>
            <Label style={{fontSize:25,fontWeight:'700'}}>{source?.currency??'NIO'}</Label>
            <Action label="Calculadora" onPress={()=>toggle('calculator')}><Calculator size={23} color={colors.muted}/></Action>
          </View>
          {expanded==='calculator' && <View style={{marginTop:12}}>
            <Field label="Operación" value={expression} onChange={setExpression} placeholder="20 + 5"/>
            <Action onPress={calculate}><Label style={{color:colors.accent}}>Calcular</Label></Action>
          </View>}
          {source && dest && source.currency!==dest.currency && <View style={{marginTop:12}}>
            <Field label={`Importe recibido (${dest.currency})`} value={received} onChange={setReceived} numeric/>
          </View>}
          {source?.currency==='USD' && dest?.currency==='USD' &&
            <Field label="Equivalente en C$" value={equivalent} onChange={setEquivalent} numeric/>}
        </View>
        <View style={{marginBottom:18}}>
          <Label style={{color:colors.muted,fontSize:16,marginBottom:5}}>Fecha</Label>
          <Action onPress={()=>toggle('date')}><Label style={{color:colors.accent,fontSize:18,fontWeight:'700'}}>
            {validDate(date)?(date===localDate()?'Hoy, ':'')+new Date(date+'T12:00:00').toLocaleDateString('es-NI',{day:'numeric',month:'long',year:'numeric',weekday:'short'}):date}
          </Label></Action>
          {expanded==='date' && <View style={{marginTop:10}}>
            <Field label="Fecha (AAAA-MM-DD)" value={date} onChange={setDate}/>
            <Field label="Hora (HH:MM)" value={time} onChange={setTime}/>
          </View>}
        </View>
        <Label style={{color:colors.muted,fontSize:16}}>Comentario</Label>
        <TextInput value={comment} onChangeText={setComment} placeholder="Comentario" placeholderTextColor="#777963" multiline
          style={{fontSize:17,color:colors.text,borderBottomWidth:2,borderColor:'#686b52',paddingVertical:6}}/>
        {!!error && <Label style={{color:'#ff9990',marginTop:12}}>{error}</Label>}
      </ScrollView>
      <View style={{paddingBottom:insets.bottom+10,paddingTop:8,alignItems:'center'}}>
        <Action disabled={!ready||busy} onPress={save} style={{backgroundColor:colors.yellow,borderRadius:30,width:'62%',alignItems:'center',paddingVertical:13}}>
          <Label style={{color:'#123b30',fontSize:18,fontWeight:'700'}}>{initial?'Guardar':'Agregar'}</Label>
        </Action>
      </View>
    </View>
  </KeyboardAvoidingView>;
}

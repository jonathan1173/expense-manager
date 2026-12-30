import {useState} from 'react';
import {TextInput, View} from 'react-native';
import {Account,Category,Currency,Kind,Movement,MovementInput,cents,localDate,localTime} from '../data/database';
import {validDate} from '../data/periods';
import {Action,Label,Sheet,TextAction,colors,ui} from './UI';

export function Field({label,value,onChange,placeholder,numeric=false,multiline=false}: {
  label:string;value:string;onChange:(s:string)=>void;placeholder?:string;numeric?:boolean;multiline?:boolean;
}) {
  return <View><Label style={{color:colors.muted,fontSize:14}}>{label}</Label>
    <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#858779"
      keyboardType={numeric?'decimal-pad':'default'} multiline={multiline} autoCapitalize="none" style={ui.field} />
  </View>;
}
export function Choice({items,selected,onSelect}: {items:{id:number;name:string}[];selected:number|null;onSelect:(id:number)=>void}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:10}}>
    {items.map(item=><Action key={item.id} onPress={()=>onSelect(item.id)}
      style={{borderRadius:18,paddingHorizontal:13,paddingVertical:8,backgroundColor:selected===item.id?colors.header:colors.card,
        borderWidth:1,borderColor:selected===item.id?colors.accent:colors.line}}>
      <Label style={{fontSize:14,color:selected===item.id?colors.accent:colors.text}}>{item.name}</Label>
    </Action>)}
  </View>;
}
export function MovementForm({initial,kind:initialKind,accounts,categories,accountId,onClose,onSave}: {
  initial?:Movement;kind:Kind;accounts:Account[];categories:Category[];accountId:number|null;
  onClose:()=>void;onSave:(m:MovementInput,id?:number)=>Promise<void>;
}) {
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
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const source=accounts.find(a=>a.id===account), dest=accounts.find(a=>a.id===incoming);
  const txCurrency=kind==='transfer'?(source?.currency??'NIO'):currency;
  const sourceValue=source?.currency===txCurrency?cents(amount):cents(accountAmount);
  const defaultValue=txCurrency==='NIO'?cents(amount):source?.currency==='NIO'?sourceValue:cents(defaultAmount);
  const destValue=dest?.currency===source?.currency?sourceValue:cents(incomingAmount);
  async function submit() {
    if (!source || !validDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      setError('Revisa la cuenta, la fecha y la hora.');return;
    }
    if (kind==='transfer' ? !dest || dest.id===source.id : !categories.some(c=>c.id===category&&c.kind===kind)) {
      setError(kind==='transfer'?'Selecciona otra cuenta de destino.':'Selecciona una categoría.');return;
    }
    if (![cents(amount),sourceValue,defaultValue,...(kind==='transfer'?[destValue]:[])].every(n=>Number.isSafeInteger(n)&&n>0)) {
      setError('Ingresa importes positivos válidos, con hasta dos decimales.');return;
    }
    setBusy(true);setError('');
    try {
      await onSave({kind,account_id:source.id,incoming_id:kind==='transfer'?dest!.id:null,
        category_id:kind==='transfer'?null:category,occurred:date+'T'+time+':00',
        account_amount:sourceValue,incoming_amount:kind==='transfer'?destValue:null,
        default_amount:defaultValue,transaction_amount:cents(amount),transaction_currency:txCurrency,tags:tags.trim(),comment:comment.trim()},initial?.id);
      onClose();
    } catch {setError('No se pudo guardar el movimiento. Intenta de nuevo.');}
    finally {setBusy(false);}
  }
  return <Sheet visible title={initial?'Editar movimiento':'Nuevo movimiento'} onClose={onClose}>
    <Choice items={[{id:0,name:'Gasto'},{id:1,name:'Ingreso'},{id:2,name:'Transferencia'}]}
      selected={['expense','income','transfer'].indexOf(kind)} onSelect={id=>{setKind((['expense','income','transfer'] as Kind[])[id]);setCategory(null);setError('');}} />
    <Label>Cuenta {kind==='transfer'?'de origen':''}</Label>
    <Choice items={accounts} selected={account} onSelect={id=>{setAccount(id);setCurrency(accounts.find(a=>a.id===id)!.currency);if(id===incoming)setIncoming(null);}} />
    {kind==='transfer'?<><Label>Cuenta de destino</Label>
      <Choice items={accounts.filter(a=>a.id!==account)} selected={incoming} onSelect={setIncoming} /></>:
      <><Label>Categoría</Label><Choice items={categories.filter(c=>c.kind===kind)} selected={category} onSelect={setCategory} /></>}
    {kind!=='transfer' && <><Label>Moneda de la operación</Label>
      <Choice items={[{id:0,name:'NIO · C$'},{id:1,name:'USD · US$'}]} selected={currency==='NIO'?0:1} onSelect={id=>setCurrency(id===0?'NIO':'USD')} /></>}
    <Field label={`Importe (${txCurrency})`} value={amount} onChange={setAmount} numeric placeholder="0.00" />
    {source?.currency!==txCurrency && <Field label={`Importe en cuenta (${source?.currency})`} value={accountAmount} onChange={setAccountAmount} numeric />}
    {txCurrency!=='NIO' && source?.currency!=='NIO' && <Field label="Equivalente en C$" value={defaultAmount} onChange={setDefaultAmount} numeric />}
    {kind==='transfer' && dest && dest.currency!==source?.currency && <Field label={`Importe recibido (${dest.currency})`} value={incomingAmount} onChange={setIncomingAmount} numeric />}
    <Field label="Fecha (AAAA-MM-DD)" value={date} onChange={setDate} />
    <Field label="Hora (HH:MM)" value={time} onChange={setTime} />
    <Field label="Etiquetas" value={tags} onChange={setTags} placeholder="Ej. trabajo, casa" />
    <Field label="Comentario" value={comment} onChange={setComment} multiline />
    {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={onClose} />
      <Action disabled={busy} onPress={submit} style={{backgroundColor:colors.yellow,borderRadius:20,paddingHorizontal:20,paddingVertical:10}}>
        <Label style={{color:colors.bg,fontWeight:'700'}}>Guardar</Label></Action></View>
  </Sheet>;
}

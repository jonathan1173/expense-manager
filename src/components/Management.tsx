import {useState} from 'react';
import {View} from 'react-native';
import type {SQLiteDatabase} from 'expo-sqlite';
import {Account,Category,Currency,Movement,balance,cents} from '../data/database';
import {Action,Label,Sheet,TextAction,colors,ui} from './UI';
import {Choice,Field} from './MovementForm';
import {OutlineIcon} from './OutlineIcon';

export function AccountForm({db,initial,movements,onDone,onClose}: {db:SQLiteDatabase;initial?:Account;movements:Movement[];onDone:()=>Promise<void>;onClose:()=>void}) {
  const [name,setName]=useState(initial?.name??'');
  const [currency,setCurrency]=useState<Currency>(initial?.currency??'NIO');
  const [opening,setOpening]=useState(String((initial?balance(initial,movements):0)/100));
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function save() {
    const negative=opening.trim().startsWith('-');
    const amount=cents(negative?opening.trim().slice(1):opening);
    if (!name.trim() || !Number.isSafeInteger(amount)) {setError('Ingresa un nombre y un saldo válido.');return;}
    setBusy(true);
    try {
      if(initial) {
        const target=negative?-amount:amount;
        const adjustedOpening=target-(balance(initial,movements)-initial.opening);
        await db.runAsync('UPDATE accounts SET name=?,opening=? WHERE id=?',name.trim(),adjustedOpening,initial.id);
      }
      else await db.runAsync('INSERT INTO accounts(name,currency,opening,color) VALUES (?,?,?,?)',name.trim(),currency,negative?-amount:amount,'#67a58e');
      await onDone();onClose();
    } catch {setError('No se pudo guardar la cuenta.');} finally {setBusy(false);}
  }
  return <Sheet visible title={initial?'Editar cuenta':'Nueva cuenta'} onClose={onClose}>
    <Field label="Nombre" value={name} onChange={setName} />
    {!initial && <><Label>Moneda</Label><Choice items={[{id:0,name:'NIO · C$'},{id:1,name:'USD · US$'}]} selected={currency==='NIO'?0:1} onSelect={id=>setCurrency(id===0?'NIO':'USD')} /></>}
    <Field label={`Saldo ${initial?'actual':'inicial'} (${currency})`} value={opening} onChange={setOpening} numeric />
    {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={onClose} /><Action disabled={busy} onPress={save}><Label style={{color:colors.accent}}>Guardar</Label></Action></View>
  </Sheet>;
}
export function CategoryForm({db,onDone,onClose}: {db:SQLiteDatabase;onDone:()=>Promise<void>;onClose:()=>void}) {
  const [name,setName]=useState(''); const [kind,setKind]=useState<'expense'|'income'>('expense');
  const [error,setError]=useState('');
  async function save() {
    if (!name.trim()) {setError('Ingresa un nombre.');return;}
    try {
      await db.runAsync('INSERT INTO categories(name,kind,color,icon) VALUES (?,?,?,?)',name.trim(),kind,'#67a58e','●');
      await onDone();onClose();
    } catch {setError('No se pudo guardar la categoría.');}
  }
  return <Sheet visible title="Nueva categoría" onClose={onClose}>
    <Choice items={[{id:0,name:'Gasto'},{id:1,name:'Ingreso'}]} selected={kind==='expense'?0:1} onSelect={id=>setKind(id===0?'expense':'income')} />
    <Field label="Nombre" value={name} onChange={setName} />
    {!!error && <Label style={{color:'#ff9990'}}>{error}</Label>}
    <View style={ui.buttonRow}><TextAction title="Cancelar" onPress={onClose} /><TextAction title="Guardar" onPress={save} /></View>
  </Sheet>;
}
export function CategoryBadge({category,size=36}: {category:Category;size?:number}) {
  return <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:category.color,alignItems:'center',justifyContent:'center'}}>
    <OutlineIcon icon={category.icon} size={size*.62}/>
  </View>;
}

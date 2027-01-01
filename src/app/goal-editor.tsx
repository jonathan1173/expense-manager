import {useState} from 'react';
import {Alert,KeyboardAvoidingView,Platform,ScrollView,TextInput,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Trash2} from 'lucide-react-native';
import type {SQLiteDatabase} from 'expo-sqlite';
import {useLedger} from '../data/useLedger';
import {useGoals} from '../data/useGoals';
import {CategoryGoal,deleteGoal,saveGoal} from '../data/goals';
import {BudgetPeriod,budgetInput,budgetRange,historicalAverage,parseBudgetAmount} from '../data/budgets';
import {localDate,money,readData} from '../data/database';
import {PageHeader} from '../components/AppNavigation';
import {CategoryBadge} from '../components/Management';
import {Action,Label,colors} from '../components/UI';
import {useTheme} from '../components/Theme';

export default function GoalEditor() {
  useTheme();
  const {id}=useLocalSearchParams<{id?:string}>();
  const {db,data,error:ledgerError}=useLedger(), {goals,error}=useGoals(), insets=useSafeAreaInsets();
  if(!data||!goals) return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Metas"/><Label style={{padding:16,color:colors.muted}}>{error||ledgerError||'Cargando…'}</Label>
  </View>;
  return <GoalEditorForm key={id??'new'} id={id} db={db} data={data} goals={goals} bottomInset={insets.bottom}/>;
}
function GoalEditorForm({id,db,data,goals,bottomInset}:{
  id?:string;db:SQLiteDatabase;data:Awaited<ReturnType<typeof readData>>;goals:CategoryGoal[];bottomInset:number;
}) {
  const editing=id!==undefined, initial=goals.find(g=>g.category_id===Number(id));
  const [categoryId,setCategoryId]=useState<number|null>(initial?.category_id??null);
  const [period,setPeriod]=useState<BudgetPeriod>(initial?.period??'week');
  const [amount,setAmount]=useState(initial?budgetInput(initial.amount):''),[choosing,setChoosing]=useState(!editing);
  const [message,setMessage]=useState(editing&&!initial?'Meta no encontrada.':''),[busy,setBusy]=useState(false);
  const available=(data?.categories??[]).filter(c=>c.kind==='expense'&&!goals?.some(g=>g.category_id===c.id));
  const category=data?.categories.find(c=>c.id===categoryId);
  const parsed=parseBudgetAmount(amount), value=Number.isFinite(parsed)?parsed:0;
  const [start]=budgetRange(localDate(),period);
  const average=categoryId===null?null:historicalAverage(data?.movements??[],categoryId,start,period);
  function changeAmount(s:string) {
    if(/^\d*(?:[.,]\d{0,2})?$/.test(s)&&s!=='.'&&s!==',') {setAmount(s);setMessage('');}
  }
  function close() {if(router.canGoBack()) router.back();else router.replace('/budgets');}
  async function save() {
    if(categoryId===null||!category||category.kind!=='expense'||!Number.isSafeInteger(parsed)||parsed<=0) {
      setMessage('Selecciona una categoría y un límite mayor que cero.');return;
    }
    setBusy(true);setMessage('');
    try {await saveGoal(db,{category_id:categoryId,period,amount:parsed},editing);close();}
    catch {setMessage('No se pudo guardar la meta. Revisa si la categoría ya tiene una.');}
    finally {setBusy(false);}
  }
  function remove() {
    if(categoryId===null) return;
    Alert.alert('Eliminar meta',`Se eliminará la meta de ${category?.name??'esta categoría'}. Los gastos se conservarán.`,[
      {text:'Cancelar',style:'cancel'},
      {text:'Eliminar',style:'destructive',onPress:()=>{void (async()=>{
        setBusy(true);
        try {await deleteGoal(db,categoryId);close();} catch {setMessage('No se pudo eliminar la meta.');}
        finally {setBusy(false);}
      })();}},
    ]);
  }
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:colors.bg}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <PageHeader title={editing?'Editar meta':'Nueva meta'} onBack={close}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:18,width:'100%',maxWidth:600,alignSelf:'center'}}>
      <View style={{gap:9}}>
        <Label style={{fontSize:16,color:colors.muted}}>Categoría</Label>
        {category && !choosing && <View style={{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.card,padding:12,borderRadius:14}}>
          <CategoryBadge category={category}/><Label style={{flex:1,fontSize:18}}>{category.name}</Label>
          {!editing && <Action onPress={()=>setChoosing(true)}><Label style={{color:colors.accent}}>Cambiar</Label></Action>}
        </View>}
        {choosing && !editing && <>
          {!available.length && goals && data && <Label style={{color:colors.muted}}>No hay categorías de gasto disponibles sin meta.</Label>}
          {available.map(c=><Action key={c.id} onPress={()=>{setCategoryId(c.id);setChoosing(false);setMessage('');}}
            style={{flexDirection:'row',alignItems:'center',gap:10,padding:9,borderRadius:12,backgroundColor:colors.card}}>
            <CategoryBadge category={c} size={32}/><Label>{c.name}</Label>
          </Action>)}
        </>}
      </View>
      <View style={{gap:9}}>
        <Label style={{fontSize:16,color:colors.muted}}>Frecuencia</Label>
        <View style={{flexDirection:'row',gap:8}}>
          {(['week','month'] as const).map(p=><Action key={p} onPress={()=>{setPeriod(p);setMessage('');}}
            style={{flex:1,alignItems:'center',padding:12,borderRadius:12,backgroundColor:period===p?colors.accent:colors.tint}}>
            <Label style={{color:period===p?colors.onAccent:colors.text}}>{p==='week'?'Semanal':'Mensual'}</Label>
          </Action>)}
        </View>
      </View>
      <View style={{gap:10}}>
        <Label style={{fontSize:16,color:colors.muted}}>Límite {period==='week'?'semanal':'mensual'} en C$</Label>
        <TextInput accessibilityLabel="Monto de la meta" value={amount} placeholder="0" placeholderTextColor={colors.muted}
          keyboardType="decimal-pad" selectTextOnFocus onChangeText={changeAmount}
          style={{backgroundColor:colors.card,borderRadius:14,padding:14,fontSize:28,fontWeight:'700',color:colors.text}}/>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {[-10,10,50,100].map(n=><Action key={n} onPress={()=>changeAmount(budgetInput(Math.max(0,value+n*100)))}
            style={{backgroundColor:colors.tint,borderRadius:18,paddingHorizontal:13,paddingVertical:9}}>
            <Label style={{fontSize:14,color:colors.accent}}>{n>0?'+':''}{n}</Label>
          </Action>)}
          {average!==null && average>0 && <Action onPress={()=>changeAmount(budgetInput(average))}
            style={{backgroundColor:colors.tint,borderRadius:18,paddingHorizontal:13,paddingVertical:9}}>
            <Label style={{fontSize:14,color:colors.accent}}>Usar promedio</Label>
          </Action>}
        </View>
        {average!==null && average>0 && <Label style={{fontSize:12,color:colors.muted}}>Promedio de los cuatro períodos anteriores · {money(average)}</Label>}
      </View>
      {editing && category && <Action disabled={busy} onPress={remove} style={{flexDirection:'row',gap:8,alignItems:'center',paddingVertical:8}}>
        <Trash2 size={19} color={colors.danger}/><Label style={{color:colors.danger}}>Eliminar meta</Label>
      </Action>}
      {!!message && <Label accessibilityRole="alert" style={{color:colors.danger}}>{message}</Label>}
    </ScrollView>
    <View style={{paddingHorizontal:16,paddingTop:10,paddingBottom:bottomInset+10,backgroundColor:colors.card}}>
      <Action disabled={busy||(editing&&categoryId===null)} onPress={()=>void save()}
        style={{backgroundColor:colors.accent,borderRadius:14,padding:15,alignItems:'center'}}>
        <Label style={{fontSize:17,color:colors.onAccent}}>{editing?'Guardar cambios':'Crear meta'}</Label>
      </Action>
    </View>
  </KeyboardAvoidingView>;
}

import {useState} from 'react';
import {ScrollView,Switch,View} from 'react-native';
import {useLedger} from '../data/useLedger';
import {saveSettings} from '../data/database';
import {AppDrawer,PageHeader} from '../components/AppNavigation';
import {Choice,Field} from '../components/MovementForm';
import {Action,Label,colors} from '../components/UI';
import {useTheme,ThemeMode} from '../components/Theme';

export default function Settings() {
  const {db,data,error,refresh}=useLedger();
  const theme=useTheme();
  const [drawer,setDrawer]=useState(false);
  const [changes,setChanges]=useState<{name:string;hidden:boolean;account:number|null}|null>(null);
  const draft=changes??{name:data?.profileName??'',hidden:data?.hideBalance??false,account:data?.selectedAccount??null};
  const [message,setMessage]=useState('');
  async function save() {
    if(!draft.name.trim()){setMessage('Escribe un nombre para el perfil.');return;}
    try {
      await saveSettings(db,{profile_name:draft.name.trim(),hide_balance:draft.hidden?'1':'0',selected_account:draft.account===null?'total':String(draft.account)});
      await refresh();setChanges(null);setMessage('Configuración guardada.');
    } catch {setMessage('No se pudo guardar la configuración.');}
  }
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Configuración" onMenu={()=>setDrawer(true)}/>
    {data && <>
      <ScrollView contentContainerStyle={{padding:16,width:'100%',maxWidth:600,alignSelf:'center'}}>
        <Label style={{fontSize:20,fontWeight:'700',marginVertical:12}}>Apariencia</Label>
        <View style={{flexDirection:'row',gap:8}}>
          {([['system','Sistema'],['light','Claro'],['dark','Oscuro']] as [ThemeMode,string][]).map(([mode,title])=>
            <Action key={mode} onPress={()=>{void theme.change(mode).catch(()=>setMessage('No se pudo guardar el tema.'));}}
              style={{flex:1,padding:12,borderRadius:12,alignItems:'center',backgroundColor:colors.card,borderWidth:1,borderColor:theme.mode===mode?colors.accent:colors.line}}>
              <Label style={{color:theme.mode===mode?colors.accent:colors.text}}>{title}</Label>
            </Action>)}
        </View>
        <Label style={{fontSize:20,fontWeight:'700',marginVertical:12}}>Perfil</Label>
        <Field label="Nombre visible" value={draft.name} onChange={name=>setChanges({...draft,name})}/>
        <Label style={{fontSize:20,fontWeight:'700',marginVertical:12}}>Pantalla de inicio</Label>
        <View style={{backgroundColor:colors.card,borderRadius:10,padding:13,flexDirection:'row',alignItems:'center'}}>
          <Label style={{flex:1}}>Ocultar saldo</Label><Switch value={draft.hidden} onValueChange={hidden=>setChanges({...draft,hidden})} trackColor={{true:colors.accent}}/>
        </View>
        <Label style={{color:colors.muted,marginTop:18}}>Cuenta predeterminada</Label>
        <Choice items={[{id:0,name:'Total'},...data.accounts]} selected={draft.account??0} onSelect={id=>setChanges({...draft,account:id===0?null:id})}/>
        <Action onPress={save} style={{backgroundColor:colors.yellow,borderRadius:22,padding:12,alignItems:'center',marginTop:15}}>
          <Label style={{color:'#123b30',fontWeight:'700'}}>Guardar cambios</Label></Action>
        {!!message && <Label style={{marginTop:12,color:colors.accent}}>{message}</Label>}
      </ScrollView>
      <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>
    </>}
    {!!error && <Label style={{color:'#ff9990',margin:16}}>{error}</Label>}
  </View>;
}

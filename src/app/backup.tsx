import {useState} from 'react';
import {Platform,ScrollView,View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {Download,Upload,FileSpreadsheet} from 'lucide-react-native';
import {useLedger} from '../data/useLedger';
import {exportWorkbook,importWorkbook} from '../data/ledgerWorkbook';
import {AppDrawer,PageHeader} from '../components/AppNavigation';
import {Action,Label,colors} from '../components/UI';

import {useTheme} from '../components/Theme';

export default function Backup() {
  useTheme();
  const {db,data,refresh}=useLedger();
  const [drawer,setDrawer]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function load() {
    setBusy(true);setMessage('');
    try {
      const result=await DocumentPicker.getDocumentAsync({type:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel'],copyToCacheDirectory:true});
      if(result.canceled) return;
      if(result.assets[0].size && result.assets[0].size>10*1024*1024) throw new Error('El archivo supera el límite de 10 MB.');
      const uri=result.assets[0].uri;
      const base64=Platform.OS==='web'?await new Promise<string>(async(resolve,reject)=>{
        try {const blob=await (await fetch(uri)).blob();const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);} catch(e){reject(e);}
      }):await new File(uri).base64();
      const count=await importWorkbook(db,base64);
      await refresh();setMessage(`Importación completada. Movimientos nuevos: ${count}.`);
    } catch(e) {setMessage(e instanceof Error?e.message:'No se pudo importar el archivo.');}
    finally {setBusy(false);}
  }
  async function save() {
    setBusy(true);setMessage('');
    try {
      const base64=await exportWorkbook(db);
      if(Platform.OS==='web') {
        const link=document.createElement('a');link.href='data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,'+base64;
        link.download='gestor-cuentas.xlsx';link.click();
      } else {
        const file=new File(Paths.cache,'gestor-cuentas.xlsx');
        if(file.exists) file.delete();
        file.create();file.write(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)));
        if(!await Sharing.isAvailableAsync()) throw new Error('Compartir archivos no está disponible.');
        await Sharing.shareAsync(file.uri,{mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',UTI:'org.openxmlformats.spreadsheetml.sheet'});
      }
      setMessage('Archivo Excel preparado.');
    } catch(e) {setMessage(e instanceof Error?e.message:'No se pudo exportar el archivo.');}
    finally {setBusy(false);}
  }
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Importar y exportar" onMenu={()=>setDrawer(true)}/>
    <ScrollView contentContainerStyle={{padding:20,gap:14,maxWidth:600,width:'100%',alignSelf:'center'}}>
      <FileSpreadsheet size={32} color={colors.accent}/>
      <Label style={{fontSize:26,fontWeight:'700'}}>Archivos Excel</Label>
      <Label style={{color:colors.muted,fontWeight:'400'}}>Importa y exporta movimientos con las hojas Expenses, Income y Transfers.</Label>
      <Label style={{color:colors.muted,fontWeight:'400'}}>Puedes importar gastos e ingresos sin la columna Account. Se usará la cuenta predeterminada de la moneda indicada.</Label>
      {([{title:'Importar archivo',detail:'Selecciona un Excel para agregar sus registros.',icon:Upload,action:load},
        {title:'Exportar archivo',detail:'Guarda o comparte una copia de los datos.',icon:Download,action:save}]).map(item=>
        <Action key={item.title} disabled={busy} onPress={()=>void item.action()} style={{backgroundColor:colors.card,borderRadius:16,borderWidth:1,borderColor:colors.line,padding:16,flexDirection:'row',alignItems:'center',gap:14}}>
          <item.icon size={24} color={colors.accent}/><View style={{flex:1}}>
            <Label style={{fontSize:18}}>{item.title}</Label><Label style={{color:colors.muted,fontWeight:'400'}}>{item.detail}</Label>
          </View>
        </Action>)}
      {!!message && <Label accessibilityRole="alert" style={{color:colors.accent}}>{message}</Label>}
    </ScrollView>
    {data && <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>}
  </View>;
}

import {Modal,Pressable,ScrollView,View,useWindowDimensions} from 'react-native';
import {router} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Account,Movement,balance,money} from '../data/database';
import {Action,Glyph,Label,colors} from './UI';
import {House,Wallet,Tags,Settings,FileSpreadsheet,ChartPie,ArrowLeftRight,ArrowLeft,Plus} from 'lucide-react-native';

type Ledger={accounts:Account[];movements:Movement[];hideBalance:boolean;profileName:string};
export function totalBalances(accounts:Account[],movements:Movement[]) {
  const nio=accounts.filter(a=>a.currency==='NIO').reduce((n,a)=>n+balance(a,movements),0);
  const usd=accounts.filter(a=>a.currency==='USD').reduce((n,a)=>n+balance(a,movements),0);
  return money(nio)+(usd?' · '+money(usd,'USD'):'');
}
const links=[
  {name:'Inicio',icon:House,path:'/'},
  {name:'Cuentas',icon:Wallet,path:'/accounts'},
  {name:'Gráficos',icon:ChartPie,path:'/charts'},
  {name:'Transferencias',icon:ArrowLeftRight,path:'/transfers'},
  {name:'Categorías',icon:Tags,path:'/categories'},
  {name:'Importar y exportar',icon:FileSpreadsheet,path:'/backup'},
  {name:'Configuración',icon:Settings,path:'/settings'},
] as const;
export function AppDrawer({visible,onClose,data}: {visible:boolean;onClose:()=>void;data:Ledger}) {
  const insets=useSafeAreaInsets(), {width}=useWindowDimensions();
  function go(path:typeof links[number]['path']) {
    onClose();
    if(path==='/') router.dismissTo('/');
    else router.navigate(path);
  }
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={{flex:1,backgroundColor:'rgba(0,0,0,.58)',flexDirection:'row'}}>
      <View style={{width:Math.min(width*.84,360),backgroundColor:colors.header,paddingTop:insets.top+12,paddingBottom:insets.bottom}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:13,paddingHorizontal:16,paddingBottom:16,borderBottomWidth:1,borderColor:'#618070'}}>
          <View style={{width:48,height:48,borderRadius:24,borderWidth:1.5,borderColor:colors.accent,backgroundColor:'#386451',alignItems:'center',justifyContent:'center'}}>
            <Label style={{fontSize:23,color:colors.text}}>{data.profileName.charAt(0).toUpperCase()}</Label>
          </View>
          <View style={{flex:1}}><Label style={{fontSize:20,fontWeight:'700'}}>{data.profileName}</Label>
            <Label style={{fontSize:16}}>Saldo: {data.hideBalance?'••••':totalBalances(data.accounts,data.movements)}</Label></View>
        </View>
        <ScrollView contentContainerStyle={{paddingTop:12}}>
          {links.map(l=><Action key={l.path} onPress={()=>go(l.path)} style={{flexDirection:'row',alignItems:'center',gap:17,paddingHorizontal:18,paddingVertical:13}}>
            <l.icon size={22} color={colors.muted} strokeWidth={1.8}/>
            <Label style={{fontSize:18,fontWeight:'700'}}>{l.name}</Label>
          </Action>)}
        </ScrollView>
      </View>
      <Pressable accessibilityLabel="Cerrar menú" onPress={onClose} style={{flex:1}}/>
    </View>
  </Modal>;
}
export function PageHeader({title,onMenu,onBack}: {title:string;onMenu?:()=>void;onBack?:()=>void}) {
  const insets=useSafeAreaInsets();
  return <View style={{paddingTop:insets.top+8,paddingBottom:14,paddingHorizontal:16,backgroundColor:colors.header,
    borderBottomLeftRadius:30,borderBottomRightRadius:30,flexDirection:'row',alignItems:'center'}}>
    <View style={{width:38,alignItems:'flex-start'}}>
      <Action label={onMenu?'Abrir menú':'Volver'} onPress={onMenu??onBack??(()=>router.back())} style={{padding:4}}>
        {onMenu?<Glyph name="menu" size={22}/>:<ArrowLeft size={22} color={colors.text}/>}
      </Action>
    </View>
    <Label style={{flex:1,textAlign:'center',fontSize:21,fontWeight:'700',color:colors.text}}>{title}</Label>
    <View style={{width:38}}/>
  </View>;
}
export function RoundAdd({onPress,label='Añadir'}: {onPress:()=>void;label?:string}) {
  return <Action label={label} onPress={onPress} style={{alignSelf:'center',width:54,height:54,borderRadius:27,backgroundColor:colors.yellow,alignItems:'center',justifyContent:'center',marginVertical:14}}>
    <Plus size={26} color="#123b30"/>
  </Action>;
}

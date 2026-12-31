import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Menu,Wallet,ReceiptText,Pencil,ChevronLeft,ChevronRight,ChevronDown,Plus,X} from 'lucide-react-native';
import Svg,{Circle,G} from 'react-native-svg';
import {colors} from './Theme';
export {colors} from './Theme';

export function Label({children, style,accessibilityRole}: {children:React.ReactNode; style?:any;accessibilityRole?:React.ComponentProps<typeof Text>['accessibilityRole']}) {
  return <Text accessibilityRole={accessibilityRole} style={[{color:colors.text,fontSize:16,fontWeight:'600'},style]}>{children}</Text>;
}
export function Action({children,onPress,style,disabled=false,label}: {
  children:React.ReactNode; onPress:()=>void; style?:any; disabled?:boolean;label?:string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({pressed})=>[style,{opacity:disabled?0.45:pressed?0.7:1}]}>{children}</Pressable>;
}
export function Sheet({visible,title,onClose,children}: {
  visible:boolean; title:string; onClose:()=>void; children:React.ReactNode;
}) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={ui.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={ui.sheet}>
        <View style={ui.sheetHead}><Label style={{fontSize:24,fontWeight:'700',flex:1}}>{title}</Label>
          <Action label="Cerrar" onPress={onClose} style={{padding:8}}><X size={22} color={colors.muted}/></Action>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}
export function Glyph({name,size=26,color=colors.text}: {name:'menu'|'wallet'|'receipt'|'edit'|'left'|'right'|'down'|'plus';size?:number;color?:string}) {
  const Icon={menu:Menu,wallet:Wallet,receipt:ReceiptText,edit:Pencil,left:ChevronLeft,right:ChevronRight,down:ChevronDown,plus:Plus}[name];
  return <Icon size={size} color={color} strokeWidth={1.8}/>;
}
export const ui={
  overlay:{flex:1,backgroundColor:'rgba(0,0,0,0.57)',justifyContent:'center',padding:20},
  get sheet(){return {backgroundColor:colors.bg,borderRadius:18,padding:20,maxHeight:'90%' as const,width:'100%' as const,maxWidth:500,alignSelf:'center' as const};},
  sheetHead:{flexDirection:'row',alignItems:'center',marginBottom:12},
  buttonRow:{flexDirection:'row',justifyContent:'flex-end',gap:12,marginTop:18,marginBottom:4},
  textButton:{paddingVertical:10,paddingHorizontal:8},
  get field(){return {backgroundColor:colors.card,borderRadius:12,color:colors.text,paddingHorizontal:12,paddingVertical:10,fontSize:16,marginTop:5,marginBottom:10};},
  row:{flexDirection:'row',alignItems:'center'},
} as const;
export function TextAction({title,onPress}: {title:string;onPress:()=>void}) {
  return <Action onPress={onPress} style={ui.textButton}><Label style={{color:colors.accent,fontWeight:'700'}}>{title.toUpperCase()}</Label></Action>;
}

export type Slice = {color:string;amount:number};
export function Donut({size,slices,center}: {size:number;slices:Slice[];center:string}) {
  const thickness=size*.13, radius=(size-thickness)/2-2, circumference=2*Math.PI*radius;
  const total=slices.reduce((n,s)=>n+s.amount,0);
  let running=0;
  return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <Svg width={size} height={size} style={{position:'absolute'}}>
      <Circle cx={size/2} cy={size/2} r={radius} stroke={colors.line} strokeWidth={thickness} fill="none"/>
      <G rotation="-90" origin={`${size/2}, ${size/2}`}>
        {total>0 && slices.map((s,i)=>{
          const length=s.amount/total*circumference, offset=running;running+=length;
          const gap=slices.length>1?3:0;
          return <Circle key={i} cx={size/2} cy={size/2} r={radius} fill="none" stroke={s.color}
            strokeWidth={thickness} strokeDasharray={`${Math.max(0,length-gap)} ${circumference-Math.max(0,length-gap)}`} strokeDashoffset={-offset}/>;
        })}
      </G>
    </Svg>
    <View style={{width:size*.7,height:size*.7,alignItems:'center',justifyContent:'center'}}>
      <Label style={{fontSize:total>0?size*.12:size*.077,fontWeight:'700',textAlign:'center',width:'76%',color:colors.text}}>{center}</Label>
    </View>
  </View>;
}


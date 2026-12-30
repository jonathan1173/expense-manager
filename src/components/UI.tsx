import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

export const colors = {
  bg:'#1c2005', header:'#294f42', card:'#32342c', text:'#f0efde',
  muted:'#bdbfab', accent:'#49c29b', yellow:'#ffc329', line:'#55574b',
};
export function Label({children, style}: {children:React.ReactNode; style?:any}) {
  return <Text style={[{color:colors.text,fontSize:16,fontWeight:'600'},style]}>{children}</Text>;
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
          <Action onPress={onClose} style={{padding:8}}><Label style={{fontSize:24,color:colors.muted}}>×</Label></Action>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}
export function Glyph({name,size=26,color=colors.text}: {name:'menu'|'wallet'|'receipt'|'edit'|'left'|'right'|'down'|'plus';size?:number;color?:string}) {
  if (name==='menu') return <View style={{width:size,height:size,justifyContent:'center',gap:size*.16}}>
    {[0,1,2].map(i=><View key={i} style={{height:2.5,backgroundColor:color,width:'100%'}} />)}
  </View>;
  if (name==='wallet') return <View style={{width:size,height:size,justifyContent:'flex-end'}}>
    <View style={{position:'absolute',top:size*.12,left:size*.2,width:size*.59,height:size*.31,borderWidth:1.8,borderColor:color,borderRadius:3,transform:[{rotate:'-12deg'}]}} />
    <View style={{height:size*.72,borderWidth:1.8,borderColor:color,borderRadius:3,justifyContent:'center',alignItems:'flex-end'}}>
      <View style={{width:size*.38,height:size*.31,borderWidth:1.8,borderColor:color,borderRadius:3,alignItems:'center',justifyContent:'center'}}>
        <View style={{width:3,height:3,borderRadius:2,backgroundColor:color}} />
      </View>
    </View>
  </View>;
  if (name==='receipt') return <View style={{width:size*.78,height:size,borderWidth:2,borderColor:color,borderRadius:3,justifyContent:'center',paddingHorizontal:3,gap:3}}>
    {[0,1,2,3].map(i=><View key={i} style={{height:1.5,backgroundColor:color,width:i===3?'55%':'100%'}} />)}
  </View>;
  const glyph={edit:'✎',left:'‹',right:'›',down:'▾',plus:'＋'}[name];
  return <Text style={{fontSize:size,color,lineHeight:size*1.12,fontWeight:name==='plus'?'400':'600',includeFontPadding:false}}>{glyph}</Text>;
}
export const ui=StyleSheet.create({
  overlay:{flex:1,backgroundColor:'rgba(0,0,0,0.57)',justifyContent:'center',padding:20},
  sheet:{backgroundColor:colors.bg,borderRadius:14,padding:20,maxHeight:'90%',width:'100%',maxWidth:500,alignSelf:'center'},
  sheetHead:{flexDirection:'row',alignItems:'center',marginBottom:12},
  buttonRow:{flexDirection:'row',justifyContent:'flex-end',gap:12,marginTop:18,marginBottom:4},
  textButton:{paddingVertical:10,paddingHorizontal:8},
  field:{backgroundColor:colors.card,borderRadius:9,color:colors.text,paddingHorizontal:12,paddingVertical:10,fontSize:16,marginTop:5,marginBottom:10},
  row:{flexDirection:'row',alignItems:'center'},
});
export function TextAction({title,onPress}: {title:string;onPress:()=>void}) {
  return <Action onPress={onPress} style={ui.textButton}><Label style={{color:colors.accent,fontWeight:'700'}}>{title.toUpperCase()}</Label></Action>;
}

export type Slice = {color:string;amount:number};
export function Donut({size,slices,center}: {size:number;slices:Slice[];center:string}) {
  const thickness=size*.16, inner=size-2*thickness;
  const total=slices.reduce((n,s)=>n+s.amount,0);
  let running=0;
  const stops=slices.map(s=>{running+=s.amount/total;return {...s,end:running};});
  const segments=180;
  return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <View style={{position:'absolute',width:size,height:size,borderRadius:size/2,backgroundColor:'#a6b5b0',overflow:'hidden'}}>
      {total>0 && Array.from({length:segments},(_,i)=>{
        const fraction=(i+.5)/segments;
        const slice=stops.find(s=>fraction<=s.end) ?? stops[stops.length-1];
        return <View key={i} style={{position:'absolute',width:size,height:size,transform:[{rotate:`${i*360/segments}deg`}]}}>
          <View style={{position:'absolute',top:0,left:size/2-size*.012,width:size*.024,height:thickness+2,backgroundColor:slice.color}} />
        </View>;
      })}
      {total>0 && stops.slice(0,-1).map((s,i)=><View key={`boundary${i}`} style={{position:'absolute',width:size,height:size,
        transform:[{rotate:`${s.end*360}deg`}]}}>
        <View style={{position:'absolute',top:0,left:size/2-1,width:2,height:thickness+2,backgroundColor:colors.card}} />
      </View>)}
    </View>
    <View style={{width:inner,height:inner,borderRadius:inner/2,backgroundColor:colors.card,alignItems:'center',justifyContent:'center'}}>
      <View style={{position:'absolute',width:inner*.92,height:inner*.92,borderRadius:inner/2,borderWidth:3,borderStyle:'dashed',borderColor:colors.line}} />
      <Label style={{fontSize:total>0?size*.12:size*.077,fontWeight:'700',textAlign:'center',width:'76%',color:'#fafbf5'}}>{center}</Label>
    </View>
  </View>;
}

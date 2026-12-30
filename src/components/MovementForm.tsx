import {TextInput,View} from 'react-native';
import {Action,Label,colors,ui} from './UI';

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

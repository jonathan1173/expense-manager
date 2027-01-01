import {View} from 'react-native';
import {money} from '../data/database';
import {Label,colors} from './UI';

export function BudgetProgress({spent,limit,color}:{spent:number;limit:number;color:string}) {
  const ratio=limit>0?Math.min(1,spent/limit):spent>0?1:0;
  return <View style={{gap:5}}>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}>
      <Label style={{fontSize:12,color:spent>limit?colors.danger:colors.muted}}>Gastado / Meta</Label>
      <Label style={{fontSize:12,color:spent>limit?colors.danger:colors.muted}}>{money(spent)} / {money(limit)}</Label>
    </View>
    <View style={{height:7,borderRadius:4,backgroundColor:colors.line,overflow:'hidden'}}>
      <View style={{height:'100%',width:`${ratio*100}%`,borderRadius:4,backgroundColor:spent>limit?colors.danger:color}}/>
    </View>
  </View>;
}

import {useMemo,useState} from 'react';
import {ScrollView,View} from 'react-native';
import {router} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Pencil} from 'lucide-react-native';
import {useLedger} from '../data/useLedger';
import {useGoals} from '../data/useGoals';
import {goalProgress} from '../data/goals';
import {AppDrawer,PageHeader,RoundAdd} from '../components/AppNavigation';
import {CategoryBadge} from '../components/Management';
import {BudgetProgress} from '../components/BudgetProgress';
import {Action,Label,colors} from '../components/UI';
import {useTheme} from '../components/Theme';
import {localDate} from '../data/database';

export default function Budgets() {
  useTheme();
  const {data,error:ledgerError}=useLedger(), {goals,error}=useGoals(), insets=useSafeAreaInsets();
  const [drawer,setDrawer]=useState(false);
  const today=localDate();
  const progress=useMemo(()=>goalProgress(goals??[],data?.movements??[],today),[goals,data?.movements,today]);
  return <View style={{flex:1,backgroundColor:colors.bg}}>
    <PageHeader title="Metas" onMenu={()=>setDrawer(true)}/>
    <ScrollView contentContainerStyle={{padding:16,gap:12,width:'100%',maxWidth:640,alignSelf:'center'}}>
      {goals && data && !goals.length && <Label style={{color:colors.muted,textAlign:'center',marginTop:28}}>
        Aún no tienes metas. Pulsa + para crear una.
      </Label>}
      {progress.map(goal=>{
        const category=data?.categories.find(c=>c.id===goal.category_id);
        if(!category) return null;
        return <View key={goal.category_id} style={{backgroundColor:colors.card,borderRadius:18,borderWidth:1,
          borderColor:colors.line,borderLeftWidth:4,borderLeftColor:category.color,padding:14,gap:12}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
            <CategoryBadge category={category}/>
            <View style={{flex:1}}><Label style={{fontSize:18}}>{category.name}</Label>
              <Label style={{fontSize:13,color:colors.muted}}>{goal.period==='week'?'Semanal':'Mensual'}</Label></View>
            <Action label={`Editar meta de ${category.name}`} onPress={()=>router.push({pathname:'/goal-editor',params:{id:String(category.id)}})}
              style={{padding:9,borderRadius:12,backgroundColor:colors.tint}}>
              <Pencil size={19} color={colors.accent}/>
            </Action>
          </View>
          <BudgetProgress spent={goal.spent} limit={goal.amount} color={category.color}/>
        </View>;
      })}
      {!!(error||ledgerError) && <Label style={{color:colors.danger}}>{error||ledgerError}</Label>}
    </ScrollView>
    <View style={{paddingBottom:insets.bottom}}><RoundAdd label="Nueva meta" onPress={()=>router.push('/goal-editor')}/></View>
    {data && <AppDrawer visible={drawer} onClose={()=>setDrawer(false)} data={data}/>}
  </View>;
}

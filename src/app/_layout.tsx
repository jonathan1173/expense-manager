import {Stack} from 'expo-router';
import {SQLiteProvider} from 'expo-sqlite';
import {StatusBar} from 'expo-status-bar';
import {Suspense} from 'react';
import {ActivityIndicator, View,useColorScheme} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {migrate} from '../data/database';
import {ThemeProvider,colors,useTheme} from '../components/Theme';

function ThemedStack() {
  const {mode}=useTheme(), scheme=useColorScheme();
  return <>
    <StatusBar style={(mode==='dark'||(mode==='system'&&scheme==='dark'))?'light':'dark'} />
    <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.bg}}} />
  </>;
}

export default function Layout() {
  return <SafeAreaProvider><View style={{flex:1,backgroundColor:'#f5f6f8'}}>
    <Suspense fallback={<View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color="#48c29b" /></View>}>
      <SQLiteProvider databaseName="gestor-cuentas.db" onInit={migrate} useSuspense>
        <ThemeProvider><ThemedStack /></ThemeProvider>
      </SQLiteProvider>
    </Suspense>
  </View></SafeAreaProvider>;
}

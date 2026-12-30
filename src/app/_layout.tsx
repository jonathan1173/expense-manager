import {Stack} from 'expo-router';
import {SQLiteProvider} from 'expo-sqlite';
import {StatusBar} from 'expo-status-bar';
import {Suspense} from 'react';
import {ActivityIndicator, View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {migrate} from '../data/database';

export default function Layout() {
  return <SafeAreaProvider><View style={{flex:1,backgroundColor:'#1c2005'}}>
    <StatusBar style="light" />
    <Suspense fallback={<View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color="#48c29b" /></View>}>
      <SQLiteProvider databaseName="gestor-cuentas.db" onInit={migrate} useSuspense>
        <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:'#1c2005'}}} />
      </SQLiteProvider>
    </Suspense>
  </View></SafeAreaProvider>;
}

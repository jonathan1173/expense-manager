import {createContext,useContext,useEffect,useState} from 'react';
import {useColorScheme} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import {saveSettings} from '../data/database';
export type ThemeMode='system'|'light'|'dark';
export const colors={bg:'#e7efed',header:'#c6e3d8',card:'#f2f7f5',text:'#20342e',muted:'#526c63',accent:'#08765e',onAccent:'#ffffff',yellow:'#f6cc68',line:'#c8dcd4',tint:'#cce9df',danger:'#b52e38'};
const light={...colors};
const dark={bg:'#17251f',header:'#285044',card:'#263a32',text:'#eef5ef',muted:'#b0c5ba',accent:'#68d3ac',onAccent:'#17382a',yellow:'#f6c449',line:'#40584d',tint:'#365b4b',danger:'#ff8585'};
const ThemeContext=createContext<{mode:ThemeMode;change:(m:ThemeMode)=>Promise<void>}>({mode:'system',change:async()=>{}});
export const useTheme=()=>useContext(ThemeContext);
export function ThemeProvider({children}:{children:React.ReactNode}) {
 const db=useSQLiteContext(), scheme=useColorScheme();
 const [mode,setMode]=useState<ThemeMode>('system');
 useEffect(()=>{void db.getFirstAsync<{value:string}>("SELECT value FROM settings WHERE key='theme'").then(row=>{
  if(row && ['system','light','dark'].includes(row.value)) setMode(row.value as ThemeMode);
 }).catch(()=>{});},[db]);
 const resolved=mode==='system'?(scheme==='dark'?'dark':'light'):mode;
 Object.assign(colors,resolved==='dark'?dark:light);
 async function change(next:ThemeMode){await saveSettings(db,{theme:next});setMode(next);}
 return <ThemeContext.Provider value={{mode,change}}>{children}</ThemeContext.Provider>;
}


import {userMessage} from './messages.mjs';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {dateKey,parseState,type State} from './model.mjs';
import {syncSchedule} from './notifications';
const KEY='ritmo-expo-state-v1';
type Store={state:State|null;day:string;error:string;message:string;busy:boolean;dismiss:()=>void;update:(fn:(s:State)=>void,schedule?:boolean)=>Promise<boolean>};
const Context=createContext<Store|null>(null);
export const useStore=()=>{const value=useContext(Context);if(!value)throw new Error('Falta el almacenamiento.');return value;};
export function StoreProvider({children}:{children:React.ReactNode}) {
  const [state,setState]=useState<State|null>(null),[day,setDay]=useState(dateKey()),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const latest=useRef<State|null>(null),pending=useRef(Promise.resolve(true));
  async function update(fn:(s:State)=>void,schedule=false) {
    const task=pending.current.catch(()=>false).then(async()=>{
      if(!latest.current)return false;setBusy(true);
      try {
        const next=JSON.parse(JSON.stringify(latest.current)) as State;fn(next);
        await AsyncStorage.setItem(KEY,JSON.stringify(next));latest.current=next;setState(next);
        if(schedule)try{await syncSchedule(next);}catch{setMessage('Guardamos tus cambios, pero no pudimos actualizar los recordatorios. Inténtalo de nuevo.');}
        return true;
      }catch(e){setMessage(userMessage(e,'No pudimos guardar tus cambios. Inténtalo de nuevo.'));return false;}
      finally{setBusy(false);}
    });
    pending.current=task;return task;
  }
  useEffect(()=>{
    let alive=true;
    (async()=>{
      try {
        const loaded=parseState(await AsyncStorage.getItem(KEY),Crypto.randomUUID);
        if(!alive)return;
        const previous=loaded.lastVisit;loaded.lastVisit=dateKey();
        await AsyncStorage.setItem(KEY,JSON.stringify(loaded));latest.current=loaded;setState(loaded);
        if(previous&&previous<dateKey())setMessage('Qué bueno que volviste. Hoy también cuenta.');
        try{await syncSchedule(loaded);}catch{setMessage('Revisa tus notificaciones para recibir recordatorios.');}
      }catch{if(alive)setError('No pudimos abrir tus hábitos. Tus datos siguen guardados. Cierra y vuelve a abrir Ritmo para intentarlo de nuevo.');}
    })();
    const timer=setInterval(()=>setDay(dateKey()),15000);
    const subscription=AppState.addEventListener('change',status=>{if(status==='active'){setDay(dateKey());if(latest.current)syncSchedule(latest.current).catch(()=>setMessage('No pudimos actualizar tus recordatorios. Inténtalo de nuevo.'));}});
    return()=>{alive=false;clearInterval(timer);subscription.remove();};
  },[]);
  return <Context.Provider value={{state,day,error,message,busy,dismiss:()=>setMessage(''),update}}>{children}</Context.Provider>;
}

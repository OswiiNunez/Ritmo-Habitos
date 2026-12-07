import {useEffect} from 'react';
import {Stack,router} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import * as N from 'expo-notifications';
import {StoreProvider} from '../store';
import {CATEGORIES} from '../model.mjs';
export default function Layout(){
  useEffect(()=>{
    const open=(response:N.NotificationResponse)=>{
      const category=String(response.notification.request.content.data?.category||'all');
      router.replace({pathname:'/',params:{category:category in CATEGORIES?category:'all'}});
    };
    const sub=N.addNotificationResponseReceivedListener(open);
    N.getLastNotificationResponseAsync().then(response=>{if(response){open(response);N.clearLastNotificationResponseAsync().catch(()=>{});}}).catch(()=>{});
    return()=>sub.remove();
  },[]);
  return <SafeAreaProvider><StoreProvider><StatusBar style="dark"/><Stack screenOptions={{headerShown:false}}/></StoreProvider></SafeAreaProvider>;
}

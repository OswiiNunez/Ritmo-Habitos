import {userError} from './messages.mjs';
import {reconcile,OWNER} from './scheduler.mjs';

// Aislado del runtime para probar el fallo real del canal y la secuencia de permisos.
export function createNotificationService({driver,platform,importance,provisionalStatus,timeIntervalType}) {
  let channelTask=null, channelMode=platform==='android'?'pending':'not-needed', queue=Promise.resolve();
  const allows=p=>Boolean(p.granted || p.ios?.status===provisionalStatus);
  const knownChannelFailure=e=>/NullPointerException/.test(String(e?.message||e)) && /setNotificationChannelAsync|ExpoNotificationChannelManager/.test(String(e?.message||e));
  async function permissionState() {
    const p=await driver.getPermissionsAsync();
    return {allowed:allows(p),status:p.status,canAskAgain:p.canAskAgain!==false};
  }
  async function channel() {
    if(platform!=='android')return null;
    if(!channelTask)channelTask=(async()=>{
      try {
        const created=await driver.setNotificationChannelAsync('habitos',{name:'Recordatorios de hábitos',importance,sound:'default'});
        channelMode=created?'custom':'default';
        return created?'habitos':null;
      }catch(e){
        if(!knownChannelFailure(e)){channelTask=null;throw e;}
        // Expo Go 58: el gestor de canales puede fallar antes de pedir permiso.
        // Omitir channelId permite que el constructor nativo use su canal fallback.
        channelMode='default';
        return null;
      }
    })();
    return channelTask;
  }
  async function requestPermission() {
    await channel();
    const before=await permissionState();
    if(before.allowed)return true;
    if(!before.canAskAgain)return false;
    const result=await driver.requestPermissionsAsync();
    return allows(result);
  }
  function syncSchedule(state) {
    const snapshot=JSON.parse(JSON.stringify(state));
    const job=queue.catch(()=>{}).then(async()=>{
      const p=await permissionState();
      const channelId=p.allowed?await channel():null;
      await reconcile(driver,snapshot,p.allowed,channelId);
    });
    queue=job;return job;
  }
  async function testNotification() {
    if(!await requestPermission())throw userError('Permite las notificaciones en los ajustes del teléfono y vuelve a intentarlo.');
    const channelId=await channel();
    return driver.scheduleNotificationAsync({identifier:'ritmo.test',content:{title:'Prueba de Ritmo',body:'¡Así verás tus recordatorios! Un pequeño paso también cuenta.',sound:'default',data:{owner:OWNER,category:'all'}},trigger:{type:timeIntervalType,seconds:5,repeats:false,...(channelId?{channelId}:{})}});
  }
  return {channel,permissionState,granted:async()=>(await permissionState()).allowed,requestPermission,syncSchedule,testNotification,diagnostics:()=>({channelMode,warning:channelMode==='default'?'Expo Go no pudo configurar el canal de hábitos. Se intentará usar el canal predeterminado; comprueba la entrega con el aviso de prueba.':''})};
}

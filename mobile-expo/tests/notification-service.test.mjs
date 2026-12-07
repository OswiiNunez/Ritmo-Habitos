import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNotificationService} from '../src/notification-service.mjs';
import {initialState} from '../src/model.mjs';
import {OWNER} from '../src/scheduler.mjs';

const channelCrash=new Error("Call to function 'ExpoNotificationChannelManager.setNotificationChannelAsync' has been rejected. Caused by: java.lang.NullPointerException: getClass() on a null object reference");
function setup({allowed=false,canAskAgain=true,crash=null,platform='android'}={}) {
  const calls=[],scheduled=[];let permission={granted:allowed,status:allowed?'granted':'denied',canAskAgain};
  const driver={
    getPermissionsAsync:async()=>{calls.push('permission');return permission;},
    requestPermissionsAsync:async()=>{calls.push('request');permission={...permission,granted:true,status:'granted'};return permission;},
    setNotificationChannelAsync:async()=>{calls.push('channel');if(crash)throw crash;return {id:'habitos'};},
    getAllScheduledNotificationsAsync:async()=>[{identifier:'ritmo.habit.old',content:{data:{owner:OWNER}}},{identifier:'other',content:{data:{owner:'otra-app'}}}],
    cancelScheduledNotificationAsync:async id=>{calls.push('cancel:'+id);},
    scheduleNotificationAsync:async item=>{calls.push('schedule');scheduled.push(item);return item.identifier;}
  };
  const service=createNotificationService({driver,platform,importance:4,provisionalStatus:3,timeIntervalType:'timeInterval'});
  return {service,calls,scheduled};
}
test('reproduce la captura: el fallo del canal no impide pedir permiso ni programar la prueba',async()=>{
  const {service,calls,scheduled}=setup({crash:channelCrash});
  assert.equal(await service.testNotification(),'ritmo.test');
  assert.ok(calls.indexOf('request')>calls.indexOf('channel'));
  assert.equal(scheduled.length,1);assert.equal(scheduled[0].trigger.seconds,5);
  assert.equal('channelId' in scheduled[0].trigger,false);
  assert.equal(service.diagnostics().channelMode,'default');assert.match(service.diagnostics().warning,/predeterminado/);
  await service.testNotification();assert.equal(calls.filter(c=>c==='channel').length,1);assert.equal(calls.filter(c=>c==='request').length,1);
});
test('si el canal funciona, los avisos usan el canal de hábitos',async()=>{
  const {service,scheduled}=setup({allowed:true});await service.testNotification();
  assert.equal(scheduled[0].trigger.channelId,'habitos');assert.equal(service.diagnostics().warning,'');
});
test('permiso bloqueado: no indica éxito ni programa avisos y ofrece ajustes',async()=>{
  const {service,calls,scheduled}=setup({canAskAgain:false,crash:channelCrash});
  assert.equal(await service.requestPermission(),false);
  await assert.rejects(service.testNotification(),/ajustes del teléfono/);
  assert.equal(calls.includes('request'),false);assert.equal(scheduled.length,0);
});
test('sin permiso, el arranque no intenta crear el canal ni programa avisos',async()=>{
  const {service,calls,scheduled}=setup({crash:channelCrash});
  await service.syncSchedule(initialState());
  assert.equal(calls.includes('channel'),false);assert.equal(scheduled.length,0);
  assert.equal(calls.includes('cancel:other'),false);
});
test('agenda diaria y re-engagement también usan el fallback y conservan avisos ajenos',async()=>{
  const {service,calls,scheduled}=setup({allowed:true,crash:channelCrash});
  const state=initialState();state.habits[0].reminder=true;state.settings.reengagement=true;
  await service.syncSchedule(state);
  assert.equal(scheduled.length,2);
  for(const item of scheduled)assert.equal('channelId' in item.trigger,false);
  assert.equal(calls.includes('cancel:ritmo.habit.old'),true);assert.equal(calls.includes('cancel:other'),false);
});
test('no oculta errores diferentes del fallo conocido de Expo Go',async()=>{
  const {service,scheduled}=setup({crash:new Error('Otro error de configuración')});
  await assert.rejects(service.testNotification(),/Otro error de configuración/);assert.equal(scheduled.length,0);
});
test('iOS no llama al gestor de canales Android',async()=>{
  const {service,calls,scheduled}=setup({platform:'ios',allowed:true});await service.testNotification();
  assert.equal(calls.includes('channel'),false);assert.equal('channelId' in scheduled[0].trigger,false);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/model.mjs';
import {planFor,reconcile,OWNER} from '../src/scheduler.mjs';
test('horario diario, categoría e ID estable al editar sin activar otros hábitos',()=>{
  const state=initialState();state.habits[0].reminder=true;state.habits[0].time='21:35';
  const plan=planFor(state);assert.equal(plan.length,1);assert.deepEqual(plan[0].trigger,{type:'daily',hour:21,minute:35,channelId:'habitos'});
  assert.equal(plan[0].content.data.category,'agua');const id=plan[0].identifier;state.habits[0].time='09:20';assert.equal(planFor(state)[0].identifier,id);
  state.settings.reengagement=true;assert.equal(planFor(state)[1].trigger.hour,20);
});
test('reconstruye agenda propia sin cancelar avisos de otro proyecto ni la prueba',async()=>{
  const state=initialState();state.habits[0].reminder=true;const calls=[];
  const driver={getAllScheduledNotificationsAsync:async()=>[
    {identifier:'ritmo.habit.old',content:{data:{owner:OWNER}}},
    {identifier:'other',content:{data:{owner:'otra-app'}}},
    {identifier:'ritmo.test',content:{data:{owner:OWNER}}}
  ],cancelScheduledNotificationAsync:async id=>calls.push(['cancel',id]),scheduleNotificationAsync:async n=>calls.push(['schedule',n.identifier])};
  await reconcile(driver,state,true);assert.deepEqual(calls,[['cancel','ritmo.habit.old'],['schedule',`ritmo.habit.${state.habits[0].id}`]]);
  calls.length=0;await reconcile(driver,state,false);assert.deepEqual(calls,[['cancel','ritmo.habit.old']]);
  calls.length=0;state.habits=[];await reconcile(driver,state,true);assert.deepEqual(calls,[['cancel','ritmo.habit.old']]);
});

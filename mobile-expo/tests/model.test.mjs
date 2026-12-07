import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState,parseState,dateKey,daysAgo,validateHabit,changeProgress,valueFor,dayStats,streak,dueReminders } from '../src/model.mjs';
test('fechas usan el calendario local, también al cambiar de mes y año',()=>{
  assert.equal(dateKey(new Date(2026,11,31,23,59)),'2026-12-31');
  assert.equal(daysAgo(1,new Date(2027,0,1,0,1)),'2026-12-31');
  assert.equal(daysAgo(1,new Date(2024,2,1)),'2024-02-29');
});
test('CRUD y progreso sobreviven serialización sin mezclar fechas',()=>{
  const s=initialState(),h=s.habits[0];
  changeProgress(s,h.id,1,'2026-12-03');changeProgress(s,h.id,2,'2026-12-04');
  assert.equal(valueFor(s,h.id,'2026-12-03'),1);assert.equal(valueFor(s,h.id,'2026-12-04'),2);
  Object.assign(h,validateHabit({...h,name:'Agua fresca',goal:9}));
  const restored=parseState(JSON.stringify(s));assert.equal(restored.habits[0].name,'Agua fresca');assert.equal(valueFor(restored,h.id,'2026-12-04'),2);
  restored.habits=restored.habits.filter(x=>x.id!==h.id);assert.equal(parseState(JSON.stringify(restored)).habits.length,2);
});
test('el progreso se limita a cero y meta; una fecha nueva empieza vacía',()=>{
  const s=initialState(),h=s.habits[0];changeProgress(s,h.id,100);assert.equal(valueFor(s,h.id),8);
  changeProgress(s,h.id,-100);assert.equal(valueFor(s,h.id),0);assert.equal(valueFor(s,h.id,'2099-01-01'),0);
});
test('promedio, metas completas y racha respetan la fecha de creación',()=>{
  const s=initialState();s.habits=s.habits.slice(0,1);s.habits[0].created=daysAgo(4);
  const h=s.habits[0];for(const offset of [1,2,3])changeProgress(s,h.id,8,daysAgo(offset));
  assert.equal(streak(s),3);changeProgress(s,h.id,4);assert.deepEqual(dayStats(s),{complete:0,total:1,percent:50});
  changeProgress(s,h.id,4);assert.equal(streak(s),4);assert.equal(dayStats(s,daysAgo(10)).total,0);
});
test('recordatorios solo en su minuto; sin duplicados ni metas completas',()=>{
  const s=initialState(),h=s.habits[0];h.reminder=true;h.time='09:15';
  const now=new Date(2026,11,3,9,15);let due=dueReminders(s,now);assert.equal(due.length,1);
  s.fired[due[0].key]=true;assert.equal(dueReminders(s,now).length,0);
  assert.equal(dueReminders(s,new Date(2026,11,4,9,15)).length,1);
  assert.equal(dueReminders(s,new Date(2026,11,4,10,0)).length,0);
  changeProgress(s,h.id,8,'2026-12-04');assert.equal(dueReminders(s,new Date(2026,11,4,9,15)).length,0);
});
test('re-engagement es voluntario y no se emite con todas las metas completas',()=>{
  const s=initialState(),now=new Date(2026,11,3,20,30);assert.equal(dueReminders(s,now).length,0);
  s.settings.reengagement=true;assert.equal(dueReminders(s,now).length,1);
  for(const h of s.habits)changeProgress(s,h.id,h.goal,dateKey(now));assert.equal(dueReminders(s,now).length,0);
});
test('rechaza datos corruptos, IDs duplicados y valores fuera de rango',()=>{
  const s=initialState(),h=s.habits[0];
  for(const bad of [{goal:0},{goal:1.5},{step:999},{time:'24:10'},{category:'otro'},{name:' '},{unit:''}])assert.throws(()=>validateHabit({...h,...bad}));
  assert.throws(()=>parseState('{'));s.habits.push({...h});assert.throws(()=>parseState(JSON.stringify(s)));
});

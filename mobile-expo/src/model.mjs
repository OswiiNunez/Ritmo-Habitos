import {userError} from './messages.mjs';
export const CATEGORIES = {
  agua: { label: 'Agua', icon: '◉', unit: 'vasos', color: 'blue' },
  ejercicio: { label: 'Ejercicio', icon: '↗', unit: 'min', color: 'orange' },
  estudio: { label: 'Estudio', icon: '▤', unit: 'min', color: 'violet' },
  personal: { label: 'Personal', icon: '✦', unit: 'veces', color: 'green' }
};
export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function daysAgo(n, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  d.setDate(d.getDate()-n);
  return dateKey(d);
}
export function validateHabit(input) {
  const name = String(input.name || '').trim();
  const goal = Number(input.goal), step = Number(input.step);
  if (!name || name.length > 60) throw userError('Escribe un nombre de entre 1 y 60 caracteres.');
  if (!CATEGORIES[input.category]) throw userError('Elige una categoría válida.');
  if (!Number.isFinite(goal) || goal < 1 || goal > 10000 || !Number.isInteger(goal)) throw userError('Elige una meta de entre 1 y 10 000, sin decimales.');
  if (!Number.isInteger(step) || step < 1 || step > goal) throw userError('La cantidad que sumas debe estar entre 1 y tu meta.');
  const unit = String(input.unit || '').trim();
  if (!unit || unit.length > 16) throw userError('Escribe una unidad de hasta 16 caracteres.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time || '')) throw userError('Elige una hora válida.');
  return { name, category: input.category, goal, step, unit, time: input.time, reminder: !!input.reminder };
}
export function initialState(makeId = () => globalThis.crypto.randomUUID()) {
  const base = [
    { name:'Tomar agua', category:'agua', goal:8, step:1, unit:'vasos', time:'09:00' },
    { name:'Mover el cuerpo', category:'ejercicio', goal:30, step:10, unit:'min', time:'18:00' },
    { name:'Un momento para aprender', category:'estudio', goal:45, step:15, unit:'min', time:'19:00' }
  ];
  return { version:1, habits:base.map((h,i)=>({...h, id:makeId(), notificationId:i+1, reminder:false, created:dateKey()})), logs:{}, nextId:4, settings:{reengagement:false}, fired:{}, lastVisit:null };
}
export function parseState(raw, makeId) {
  if (!raw) return initialState(makeId);
  const s = JSON.parse(raw);
  if (s.version !== 1 || !Array.isArray(s.habits) || !s.logs || !s.settings || !s.fired || !Number.isInteger(s.nextId) || s.nextId < 1) throw userError('Formato de datos no compatible.');
  const ids = new Set(), notificationIds = new Set();
  for (const h of s.habits) {
    validateHabit(h);
    if (typeof h.id !== 'string' || ids.has(h.id) || !Number.isInteger(h.notificationId) || h.notificationId < 1 || h.notificationId >= s.nextId || notificationIds.has(h.notificationId) || !/^\d{4}-\d{2}-\d{2}$/.test(h.created)) throw userError('Hábito no válido.');
    ids.add(h.id); notificationIds.add(h.notificationId);
  }
  for (const [day, entries] of Object.entries(s.logs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof entries !== 'object' || entries === null) throw userError('Historial no válido.');
    for (const value of Object.values(entries)) if (!Number.isInteger(value) || value < 0 || value > 10000) throw userError('Progreso no válido.');
  }
  return s;
}
export function valueFor(state, id, day = dateKey()) { return state.logs[day]?.[id] || 0; }
export function changeProgress(state, id, delta, day = dateKey()) {
  const habit = state.habits.find(h=>h.id===id);
  if (!habit) return;
  state.logs[day] ||= {};
  state.logs[day][id] = Math.max(0, Math.min(habit.goal, valueFor(state,id,day)+delta));
}
export function dayStats(state, day = dateKey()) {
  const habits = state.habits.filter(h=>h.created <= day);
  const complete = habits.filter(h=>valueFor(state,h.id,day)>=h.goal).length;
  const fraction = habits.length ? habits.reduce((sum,h)=>sum+Math.min(1,valueFor(state,h.id,day)/h.goal),0)/habits.length : 0;
  return { complete, total:habits.length, percent:Math.round(fraction*100) };
}
export function streak(state, now = new Date()) {
  let n = 0, offset = 0;
  if (!dayStats(state,daysAgo(0,now)).complete) offset = 1;
  for (; offset < 3660; offset++) {
    if (dayStats(state,daysAgo(offset,now)).complete === 0) break;
    n++;
  }
  return n;
}
export function dueReminders(state, now = new Date()) {
  const day = dateKey(now), time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  const due = state.habits.filter(h=>h.reminder && h.time===time && valueFor(state,h.id,day)<h.goal && !state.fired[`${day}:${h.id}`]).map(h=>({key:`${day}:${h.id}`,title:h.name,body:`Tu momento de hoy: ${h.goal} ${h.unit}. Cada paso cuenta.`,category:h.category}));
  if (state.settings.reengagement && time==='20:30' && dayStats(state,day).percent<100 && !state.fired[`${day}:return`]) due.push({key:`${day}:return`,title:'Todavía hay tiempo para ti',body:'Vuelve a Ritmo y da un pequeño paso hoy.',category:'all'});
  return due;
}

export const OWNER='ritmo-expo-v1';
export function planFor(state,channelId='habitos') {
  const plan=state.habits.filter(h=>h.reminder).map(h=>{
    const [hour,minute]=h.time.split(':').map(Number);
    return {identifier:`ritmo.habit.${h.id}`,content:{title:h.name,body:`Tu meta de hoy: ${h.goal} ${h.unit}. Un pequeño paso cuenta.`,sound:'default',data:{owner:OWNER,category:h.category}},trigger:{type:'daily',hour,minute,...(channelId?{channelId}:{})}};
  });
  if(state.settings.reengagement)plan.push({identifier:'ritmo.return',content:{title:'Vuelve a tu ritmo',body:'Todavía hay un momento para dar un pequeño paso.',sound:'default',data:{owner:OWNER,category:'all'}},trigger:{type:'daily',hour:20,minute:30,...(channelId?{channelId}:{})}});
  return plan;
}
export async function reconcile(driver,state,allowed,channelId='habitos') {
  const pending=await driver.getAllScheduledNotificationsAsync();
  // Expo Go puede alojar más proyectos: nunca usar cancelAllScheduledNotificationsAsync.
  for(const n of pending)if(n.content.data?.owner===OWNER&&(n.identifier.startsWith('ritmo.habit.')||n.identifier==='ritmo.return'))await driver.cancelScheduledNotificationAsync(n.identifier);
  if(!allowed)return;
  for(const notification of planFor(state,channelId))await driver.scheduleNotificationAsync(notification);
}

import './style.css';
import {userError,userMessage} from './messages.js';
import { CATEGORIES, dateKey, daysAgo, initialState, validateHabit, valueFor, changeProgress, dayStats, streak, dueReminders } from './model.js';
import { loadState, saveState } from './storage.js';
import { initNotifications, permission, enableNotifications, notify, subscribePush, unsubscribePush, extraNotificationsAvailable } from './notifications.js';

const root = document.querySelector('#app');
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const params = new URLSearchParams(location.search);
let category = CATEGORIES[params.get('category')] ? params.get('category') : 'all';
let view = 'today', state, installPrompt, notificationPermission='default', extraNotifications=false, queue=Promise.resolve();
let currentDay = dateKey(), returnMessage='';
let toastTimer;
function toast(text) {
  const box = document.querySelector('#toast');
  box.textContent=text; box.classList.add('visible');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>box.classList.remove('visible'),5000);
}
function mutate(fn) {
  queue = queue.then(async()=>{
    const next = structuredClone(state);
    fn(next);
    await saveState(next); // No confirmar cambios que no se hayan persistido.
    state=next;
    render();
    return true;
  }).catch(e=>{toast(userMessage(e,'No pudimos guardar el cambio. Inténtalo de nuevo.'));return false;});
  return queue;
}
const nav = (name,label,icon)=>`<button class="nav-item ${view===name?'active':''}" data-view="${name}" ${view===name?'aria-current="page"':''}><span aria-hidden="true">${icon}</span>${label}</button>`;
function render() {
  const stats = dayStats(state), totalStreak=streak(state);
  root.innerHTML=`<aside class="sidebar">
    <a class="brand" href="/" aria-label="Ritmo, inicio"><img src="/icons/icon.svg" alt=""/>ritmo<span>•</span></a>
    <p class="sidebar-label">TU ESPACIO PERSONAL</p>
    <nav aria-label="Navegación principal">${nav('today','Mi día','◷')}${nav('history','Mi progreso','▥')}${nav('reminders','Recordatorios','♧')}</nav>
    <div class="sidebar-note"><span class="note-icon" aria-hidden="true">✦</span><strong>Pequeños pasos.<br>Grandes cambios.</strong><p>No necesitas hacerlo perfecto. Solo seguir volviendo.</p></div>
    <div class="local-note"><span aria-hidden="true">⌂</span> Tus datos, en este dispositivo</div>
  </aside>
  <div class="workspace"><header class="topbar"><div class="breadcrumb">Mi espacio <span>/</span> <strong>${view==='today'?'Mi día':view==='history'?'Mi progreso':'Recordatorios'}</strong></div><div class="header-actions"><span id="network" class="network">${navigator.onLine?'Con conexión':'Sin conexión'}</span><button class="button light" data-action="install">Instalar app</button><button class="avatar" data-view="reminders" aria-label="Ajustes de recordatorios">R</button></div></header>
  <main id="main" tabindex="-1">${view==='today'?today(stats,totalStreak):view==='history'?historyView():remindersView()}</main>
  <footer>Hecho para tu día a día. <span>Un hábito a la vez.</span></footer></div>`;
}
function today(stats,totalStreak) {
  const date = new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  const filtered=state.habits.filter(h=>category==='all'||h.category===category);
  return `<section class="page-heading"><div><p class="eyebrow">${esc(date)}</p><h1>Hoy cuenta.</h1><p>Encuentra tu ritmo, un pequeño paso a la vez.</p></div><button class="button primary" data-action="new"><span aria-hidden="true">＋</span> Nuevo hábito</button></section>
  ${returnMessage?`<div class="welcome">${esc(returnMessage)}</div>`:''}
  <section class="overview" aria-label="Resumen de hoy"><div class="hero"><div class="hero-copy"><span class="pill">TU PROGRESO DE HOY</span><h2>${stats.percent===100&&stats.total?'¡Lo hiciste!':'Cada paso suma.'}</h2><p>${stats.complete} de ${stats.total} hábitos completados.<br>${stats.percent===100&&stats.total?'Date un momento para celebrarlo.':'Dedica un momento a lo que te hace bien.'}</p><a href="#habits">Ver mis hábitos</a></div><div class="ring" style="--progress:${stats.percent*3.6}deg" role="img" aria-label="${stats.percent} por ciento de progreso"><div><strong>${stats.percent}<small>%</small></strong><span>del día</span></div></div><div class="hero-flower" aria-hidden="true">✳</div></div>
  <div class="streak-panel"><div class="small-icon orange" aria-hidden="true">♨</div><span>Tu constancia</span><strong>${totalStreak}<small> ${totalStreak===1?'día':'días'}</small></strong><p>con al menos un hábito completo</p><div class="mini-week">${Array.from({length:7},(_,i)=>{const d=daysAgo(6-i);const complete=dayStats(state,d).complete>0;return `<span class="${complete?'done':''}" title="${d}: ${complete?'con actividad':'sin hábitos completos'}">${complete?'✓':['D','L','M','M','J','V','S'][new Date(`${d}T12:00:00`).getDay()]||'·'}</span>`}).join('')}</div></div></section>
  <section id="habits"><div class="section-title"><h2>Mis hábitos <span>${state.habits.length}</span></h2><span class="subtle">Tu compromiso contigo</span></div><div class="filters" role="group" aria-label="Filtrar hábitos">${[['all','Todos'],...Object.entries(CATEGORIES).map(([key,c])=>[key,c.label])].map(([key,label])=>`<button class="filter ${category===key?'selected':''}" data-category="${key}" aria-pressed="${category===key}">${label}</button>`).join('')}</div>
  <div class="habit-grid">${filtered.map(h=>card(h)).join('')||'<div class="empty"><span>✦</span><h3>Hay espacio para algo nuevo.</h3><p>Crea tu primer hábito en esta categoría.</p><button class="button primary" data-action="new">Crear hábito</button></div>'}</div></section>
  <section class="gentle-note"><span aria-hidden="true">✧</span><div><strong>La constancia empieza con algo pequeño.</strong><p>Un vaso de agua. Diez minutos de movimiento. Una página más.</p></div><span class="note-word">a tu ritmo</span></section>`;
}
function card(h) {
  const c=CATEGORIES[h.category], value=valueFor(state,h.id), pct=Math.round(Math.min(1,value/h.goal)*100), done=value>=h.goal;
  return `<article class="habit-card ${c.color} ${done?'complete':''}" data-habit="${esc(h.id)}"><div class="card-top"><span class="habit-icon" aria-hidden="true">${c.icon}</span><span class="category-label">${c.label}</span><button class="icon-button" data-edit="${h.id}" aria-label="Editar ${esc(h.name)}">✎</button></div><h3>${esc(h.name)}</h3><p class="habit-meta">Meta diaria · ${h.goal} ${esc(h.unit)}</p><div class="progress-number"><strong>${value}</strong><span>/ ${h.goal} ${esc(h.unit)}</span><span class="percent">${pct}%</span></div><progress value="${value}" max="${h.goal}" aria-label="Progreso de ${esc(h.name)}">${pct}%</progress><div class="card-bottom"><span class="reminder">${h.reminder?'◷ '+esc(h.time):'Sin recordatorio'}</span><div class="counter"><button data-delta="-${h.step}" data-id="${h.id}" aria-label="Restar ${h.step} a ${esc(h.name)}" ${value===0?'disabled':''}>−</button><button class="add" data-delta="${h.step}" data-id="${h.id}" aria-label="Sumar ${h.step} a ${esc(h.name)}" ${done?'disabled':''}>${done?'✓':'＋ '+h.step}</button></div></div>${done?'<span class="complete-label">✓ Meta de hoy completada</span>':''}</article>`;
}
function historyView() {
  const days=Array.from({length:14},(_,i)=>daysAgo(13-i));
  return `<section class="page-heading"><div><p class="eyebrow">PASO A PASO</p><h1>Así vas creciendo.</h1><p>Tu actividad de los últimos 14 días, guardada en este dispositivo.</p></div><button class="button light" data-action="export">Guardar una copia</button></section><section class="panel"><h2>Tu actividad reciente</h2><p class="subtle">Mira cuánto has avanzado cada día.</p><div class="history-chart">${days.map(d=>{const s=dayStats(state,d);return `<div class="day-bar"><span>${s.percent}%</span><div class="bar-track"><div style="height:${s.percent}%"></div></div><time datetime="${d}">${d.slice(8)}</time></div>`}).join('')}</div><p class="subtle">La racha cuenta días con al menos una meta completa.</p></section><section class="panel table-panel"><h2>Detalle diario</h2><div class="table-scroll"><table><caption class="sr-only">Progreso de tus hábitos actuales</caption><thead><tr><th>Fecha</th>${state.habits.map(h=>`<th>${esc(h.name)}</th>`).join('')}</tr></thead><tbody>${[...days].reverse().map(d=>`<tr><th scope="row">${d}</th>${state.habits.map(h=>`<td>${h.created>d?'—':`${valueFor(state,h.id,d)} / ${h.goal} ${esc(h.unit)}`}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="subtle">Si cambias una meta, también cambiarán los porcentajes de días anteriores.</p></section>`;
}
function remindersView() {
  const granted=notificationPermission==='granted';
  const windows=/Windows/.test(navigator.userAgent);
  return `<section class="page-heading"><div><p class="eyebrow">UN EMPUJONCITO AMABLE</p><h1>Vuelve a tu ritmo.</h1><p>Elige tus momentos. Nosotros te ayudamos a recordarlos.</p></div></section>
  <div class="settings-grid"><div class="settings-stack">
  <section class="panel notification-panel"><div class="section-title"><h2>Notificaciones</h2><span class="status ${granted?'on':''}">${granted?'Activadas':notificationPermission==='denied'?'Desactivadas':'Sin activar'}</span></div><p>Un pequeño aviso para ayudarte a cumplir tus metas.</p><div class="notification-actions"><button class="button primary" data-action="permission">${granted?'Revisar notificaciones':'Activar notificaciones'}</button><button class="button light" data-action="simulate">Probar notificación</button></div><p class="subtle">Para recibir los recordatorios a la hora que elijas, deja Ritmo abierto.</p>
  <details class="notification-help"><summary>No veo el aviso</summary><ol><li>Permite las notificaciones en los ajustes de tu navegador.</li>${windows?'<li>En Windows, abre Configuración, Sistema y Notificaciones. Permite los avisos de tu navegador y activa los avisos en pantalla.</li><li>Desactiva No molestar si quieres ver el aviso en pantalla. También puedes buscarlo junto al reloj con Windows + N.</li>':'<li>Revisa que tu equipo permita las notificaciones del navegador y que No molestar esté desactivado.</li>'}</ol></details></section>
  <section class="panel info-panel"><h2>Tu información</h2><p>Tus hábitos y avances se guardan en este dispositivo.</p><button class="button light" data-action="export">Guardar una copia</button><p class="subtle">Puedes guardar una copia de tus hábitos y avances cuando quieras.</p></section>
  ${extraNotifications?'<section class="panel extra-panel"><h2>Mantente al día</h2><p>Recibe también los avisos que te enviemos cuando no estés usando Ritmo.</p><button class="button light" data-action="push">Recibir otros avisos</button><button class="button text" data-action="unpush">Dejar de recibirlos</button></section>':''}
  </div><section class="panel schedule-panel"><h2>Tus horarios</h2><p class="subtle">${state.habits.some(h=>h.reminder)?'Elige cuándo quieres dedicar un momento a cada hábito.':'Elige un hábito y activa su recordatorio para recibir un aviso a su hora.'}</p><div class="schedule-list">${state.habits.map(h=>`<button data-edit="${h.id}"><span class="schedule-icon ${CATEGORIES[h.category].color}" aria-hidden="true">${CATEGORIES[h.category].icon}</span><span><strong>${esc(h.name)}</strong><small>${h.reminder?'Todos los días · '+h.time:'Sin recordatorio'}</small></span><span aria-hidden="true">✎</span></button>`).join('')||'<p>Añade un hábito y elige su horario.</p>'}</div><label class="toggle-row"><input id="reengagement" type="checkbox" ${state.settings.reengagement?'checked':''}/><span><strong>Un momento para volver</strong><small>Un aviso a las 20:30 si te quedan metas pendientes.</small></span></label></section></div>`;
}
function openEditor(id) {
  const h=state.habits.find(x=>x.id===id);
  const defaultCat=category==='all'?'personal':category;
  const item=h||{name:'',category:defaultCat,goal:1,step:1,unit:CATEGORIES[defaultCat].unit,time:'09:00',reminder:false};
  const dialog=document.createElement('dialog');
  dialog.innerHTML=`<form id="habit-form"><div class="dialog-heading"><div><p class="eyebrow">A TU RITMO</p><h2>${h?'Editar hábito':'Un nuevo comienzo'}</h2></div><button type="button" class="icon-button" data-close aria-label="Cerrar">×</button></div><label>Nombre del hábito<input name="name" required maxlength="60" value="${esc(item.name)}" placeholder="Por ejemplo, leer un capítulo" autocomplete="off"/></label><label>Categoría<select name="category">${Object.entries(CATEGORIES).map(([k,c])=>`<option value="${k}" ${k===item.category?'selected':''}>${c.label}</option>`).join('')}</select></label><div class="form-row"><label>Meta diaria<input name="goal" type="number" min="1" max="10000" required value="${item.goal}"/></label><label>Unidad<input name="unit" required maxlength="16" value="${esc(item.unit)}"/></label></div><div class="form-row"><label>Sumar cada vez<input name="step" type="number" min="1" max="10000" required value="${item.step}"/></label><label>Hora del recordatorio<input name="time" type="time" required value="${item.time}"/></label></div><label class="check-label"><input name="reminder" type="checkbox" ${item.reminder?'checked':''}/> Recordarme todos los días</label><p class="subtle">Deja Ritmo abierto para recibir tu recordatorio.</p><p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions">${h?'<button type="button" class="button danger" id="delete-habit">Eliminar</button>':''}<button type="button" class="button light" data-close>Cancelar</button><button class="button primary" type="submit">Guardar hábito</button></div></form>`;
  document.body.append(dialog); dialog.showModal();
  dialog.addEventListener('close',()=>dialog.remove());
  dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
  dialog.querySelector('[name=category]').onchange=e=>{if(!h)dialog.querySelector('[name=unit]').value=CATEGORIES[e.target.value].unit;};
  dialog.querySelector('#habit-form').onsubmit=async e=>{
    e.preventDefault();
    try {
      const data=new FormData(e.currentTarget), values=validateHabit({...Object.fromEntries(data),reminder:data.has('reminder')});
      const submit=dialog.querySelector('[type=submit]'); submit.disabled=true;
      const saved=await mutate(s=>{
        if(h) Object.assign(s.habits.find(x=>x.id===h.id),values);
        else {if(s.nextId>=2147483500)throw userError('No puedes añadir más hábitos por ahora.');s.habits.push({...values,id:crypto.randomUUID(),notificationId:s.nextId++,created:dateKey()});}
      });
      // Si falla el guardado, el objeto no aparece en state. Conservar el formulario.
      if(saved) {dialog.close();toast('Hábito guardado.');}
      else submit.disabled=false;
    } catch(e) {dialog.querySelector('#form-error').textContent=userMessage(e,'Revisa los datos e inténtalo de nuevo.');}
  };
  if(h)dialog.querySelector('#delete-habit').onclick=()=>{
    const button=dialog.querySelector('#delete-habit');
    if(button.dataset.confirm!=='yes'){button.dataset.confirm='yes';button.textContent='Confirmar eliminación';dialog.querySelector('#form-error').textContent='Se eliminarán este hábito y todo su historial. Pulsa de nuevo para confirmar.';return;}
    mutate(s=>{s.habits=s.habits.filter(x=>x.id!==h.id);for(const log of Object.values(s.logs))delete log[h.id];}).then(saved=>{if(saved)dialog.close();});
  };
}
function exportData() {
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ritmo-${dateKey()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
root.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.view){view=b.dataset.view;render();document.querySelector('#main').focus();return;}
  if(b.dataset.category){category=b.dataset.category;render();return;}
  if(b.dataset.edit){openEditor(b.dataset.edit);return;}
  if(b.dataset.delta){await mutate(s=>changeProgress(s,b.dataset.id,Number(b.dataset.delta)));return;}
  try {
    switch(b.dataset.action){
      case 'new':openEditor();break;
      case 'export':exportData();break;
      case 'install':
        if(installPrompt){await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;}
        else toast('En Chrome o Edge abre el menú y elige Instalar Ritmo. En iPhone: Compartir > Añadir a pantalla de inicio. Si ya está instalada, ábrela desde tus apps.');break;
      case 'permission':await enableNotifications();notificationPermission=await permission();render();toast('Tus notificaciones están activadas. Elige el horario de tus hábitos.');break;
      case 'simulate':
        b.disabled=true;b.textContent='Enviando…';
        try {await notify({title:'Prueba de Ritmo',body:'¡Así verás tus recordatorios! Un pequeño paso también cuenta.'},true);toast('Enviamos la notificación de prueba. Revisa los avisos de tu equipo.');}
        finally {b.disabled=false;b.textContent='Probar notificación';}
        break;
      case 'push':await subscribePush();toast('Ya puedes recibir los avisos adicionales.');break;
      case 'unpush':await unsubscribePush();toast('Dejaste de recibir los avisos adicionales.');break;
    }
  }catch(e){toast(userMessage(e,'No pudimos mostrar el aviso. Revisa tus notificaciones e inténtalo de nuevo.'));}
});
root.addEventListener('change',e=>{if(e.target.id==='reengagement')mutate(s=>{s.settings.reengagement=e.target.checked;});});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('online',()=>state&&render());window.addEventListener('offline',()=>state&&render());
async function tick() {
  if(!state)return;
  if(dateKey()!==currentDay){currentDay=dateKey();render();}
  if(notificationPermission!=='granted')return;
  const due=dueReminders(state);
  let saved=true;
  if(due.length)saved=await mutate(s=>{
    for(const item of due)s.fired[item.key]=true;
    const cutoff=daysAgo(7);for(const k of Object.keys(s.fired))if(k.slice(0,10)<cutoff)delete s.fired[k];
  });
  if(saved)for(const item of due)try{await notify(item);}catch(e){toast(userMessage(e,'No pudimos mostrar el aviso. Revisa tus notificaciones e inténtalo de nuevo.'));}
}
async function resume() {
  notificationPermission=await permission();render();await tick();
}
async function boot() {
  try {state=await loadState();}
  catch {root.innerHTML='<main class="fatal"><h1>No pudimos leer tus datos.</h1><p>Tus datos siguen guardados. Cierra y vuelve a abrir Ritmo para intentarlo de nuevo.</p></main>';return;}
  if(state.lastVisit && state.lastVisit<daysAgo(1))returnMessage='Qué bueno que volviste. Hoy es un buen día para empezar de nuevo.';
  state.lastVisit=dateKey();
  try{await saveState(state);}catch{toast('No pudimos guardar tus cambios. Comprueba que tengas espacio disponible e inténtalo de nuevo.');}
  render();
  try{await initNotifications();extraNotifications=await extraNotificationsAvailable();await resume();}catch(e){toast('No pudimos activar los recordatorios. Inténtalo de nuevo desde Notificaciones.');}
  if(params.get('action')==='new')openEditor();
  setInterval(()=>tick().catch(e=>toast(userMessage(e,'No pudimos mostrar el aviso. Revisa tus notificaciones e inténtalo de nuevo.'))),15000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')resume().catch(e=>toast(userMessage(e,'No pudimos mostrar el aviso. Revisa tus notificaciones e inténtalo de nuevo.')));});

}
boot();

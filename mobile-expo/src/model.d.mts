export type Category = 'agua'|'ejercicio'|'estudio'|'personal';
export interface Habit { id:string; notificationId:number; created:string; name:string; category:Category; goal:number; step:number; unit:string; time:string; reminder:boolean }
export interface State { version:number; habits:Habit[]; logs:Record<string,Record<string,number>>; nextId:number; settings:{reengagement:boolean}; fired:Record<string,boolean>; lastVisit:string|null }
export const CATEGORIES:Record<Category,{label:string;icon:string;unit:string;color:string}>;
export function dateKey(date?:Date):string;
export function daysAgo(n:number,now?:Date):string;
export function initialState(makeId?:()=>string):State;
export function parseState(raw:string|null,makeId?:()=>string):State;
export function validateHabit(input:unknown):Omit<Habit,'id'|'notificationId'|'created'>;
export function valueFor(state:State,id:string,day?:string):number;
export function changeProgress(state:State,id:string,delta:number,day?:string):void;
export function dayStats(state:State,day?:string):{complete:number;total:number;percent:number};
export function streak(state:State,now?:Date):number;

import { parseState } from './model.js';
const KEY = 'ritmo-state-v1';
export async function loadState() { return parseState(localStorage.getItem(KEY)); }
export async function saveState(state) { localStorage.setItem(KEY,JSON.stringify(state)); }

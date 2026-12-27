import { KNOWN_KEY } from './data/known';
import { THEME_STORAGE_KEY } from './engine/keys';

/**
 * Runs in the page's head before anything draws. Sets the picked theme, and marks a browser that was
 * signed in last time so the welcome page is not flashed at its owner.
 * This file must stay a plain module: text exported from a 'use client' file reaches the server as a stub, not as text.
 */
export const bootScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;if(localStorage.getItem(${JSON.stringify(KNOWN_KEY)})==='1')document.documentElement.dataset.known='1'}catch(e){}`;

import { think } from './ai.js';
onmessage = e => postMessage(think(e.data.st, e.data.level));

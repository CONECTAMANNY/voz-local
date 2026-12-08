// End-to-end check with the real engine: used by CI on each operating system.
import { statSync } from 'node:fs';
import { speak } from '../src/index.js';

const { seconds } = await speak({ text: 'Mañana el niño comerá piñones.', output: 'check.wav', log: console.log });
console.log(`${process.platform}: ${seconds.toFixed(2)} s, ${statSync('check.wav').size} bytes`);
// Correct text lasts about 1.7 s. With garbled accents it lasts about 3.3 s.
if (seconds < 1.3 || seconds > 2.2) throw new Error('unexpected duration: were the accents garbled?');

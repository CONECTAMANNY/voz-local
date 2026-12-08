// Downloads each catalog voice, speaks one sentence with it and prints its MODEL_CARD.
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createSynth, setup, VOICES } from '../src/index.js';

const SENTENCES = {
  es: 'Mañana el niño comerá piñones.',
  en: 'The quick brown fox jumps over the lazy dog.',
  fr: 'Voici un petit essai de synthèse vocale.',
  de: 'Dies ist ein kurzer Test der Sprachausgabe.',
  it: 'Questa è una breve prova di sintesi vocale.',
  pt: 'Este é um pequeno teste de síntese de voz.',
  ca: 'Això és una petita prova de veu.',
};

const failed = [];
const done = new Set();
for (const [id, v] of Object.entries(VOICES)) {
  console.log(`\n=== ${id} (${v.model}, speaker ${v.speaker})`);
  try {
    const dir = await setup(id, { log: console.log });
    const synth = await createSynth(dir, { speaker: v.speaker });
    const { samples, sampleRate } = synth(SENTENCES[id.slice(0, 2)]);
    const seconds = samples.length / sampleRate;
    if (seconds < 0.8 || seconds > 10) throw new Error(`unexpected duration ${seconds}`);
    console.log(`ok ${id} ${seconds.toFixed(2)} s`);
    if (!done.has(v.model)) {
      const files = await readdir(dir);
      if (files.includes('MODEL_CARD')) console.log(`--- CARD ${v.model}\n${await readFile(join(dir, 'MODEL_CARD'), 'utf8')}--- END`);
      const json = files.find((f) => f.endsWith('.onnx.json'));
      if (json) console.log('speakers', JSON.stringify(JSON.parse(await readFile(join(dir, json), 'utf8')).speaker_id_map));
      done.add(v.model);
    }
  } catch (err) {
    console.log(`FAIL ${id}: ${err.message}`);
    failed.push(id);
  }
}
if (failed.length) throw new Error(`voices failed: ${failed.join(', ')}`);

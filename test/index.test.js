import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createSynth, decodeText, encodeWav, resolveVoice, speak, splitText, stripMarkdown, toSrt, VOICES } from '../src/index.js';

// Fake engine: 100 samples per call at 1000 Hz.
const fake = (seen = []) => (text) => {
  seen.push(text);
  return { samples: new Float32Array(100).fill(0.5), sampleRate: 1000 };
};
const tmp = () => mkdtemp(join(tmpdir(), 'vl-test-'));

test('every catalog voice has a model name, a checksum and a licence', () => {
  for (const v of Object.values(VOICES)) {
    assert.match(v.model, /^vits-piper-[a-z]{2}_[A-Z]{2}-\w+-(x_low|low|medium|high)$/);
    assert.match(v.sha256, /^[0-9a-f]{64}$/);
    assert.ok(v.license);
  }
});

test('Spanish, English, Portuguese, German and French have male and female voices', () => {
  for (const language of ['es', 'en', 'pt', 'de', 'fr']) {
    for (const gender of ['female', 'male']) {
      assert.ok(Object.entries(VOICES).some(([id, v]) => id.startsWith(language) && v.gender === gender), `${language} ${gender}`);
    }
  }
});

test('resolveVoice accepts catalog ids and Piper names, rejects the rest', () => {
  assert.equal(resolveVoice('es-es-female').speaker, 1);
  assert.equal(resolveVoice('fr_FR-tom-medium').model, 'vits-piper-fr_FR-tom-medium');
  for (const bad of ['../x', 'toString', 'es', 'fr_FR-tom-medium/..']) assert.throws(() => resolveVoice(bad), /unknown voice/);
});

test('splitText keeps every word and respects the limit', () => {
  const text = 'Primera frase. ¿Segunda frase? Una palabra larguísima: ' + 'a'.repeat(50) + '. Fin 3.14 ok';
  const chunks = splitText(text, 20);
  assert.ok(chunks.every((c) => c.length <= 20));
  assert.equal(chunks.join('').replace(/ /g, ''), text.replace(/ /g, ''));
});

test('splitText drops text with nothing to pronounce', () => {
  assert.deepEqual(splitText('  \n '), []);
  assert.deepEqual(splitText('... --- !'), []);
});

test('stripMarkdown keeps the words and drops the markup', () => {
  const md = '---\ntitle: x\n---\n# Título\n\n- **Uno** con [enlace](http://a.com) y ![img](a.png)\n> cita `code` mi_variable\n\n```js\nno()\n```\n';
  assert.equal(stripMarkdown(md).replace(/\s+/g, ' '), 'Título. Uno con enlace y cita code mi_variable');
});

test('encodeWav writes sizes and clips out-of-range samples', () => {
  const out = encodeWav(new Float32Array([0, 2, -2]), 8000);
  assert.equal(out.length, 50);
  assert.equal(out.readUInt32LE(4), 42);
  assert.equal(out.readUInt32LE(24), 8000);
  assert.equal(out.readInt16LE(46), 32767);
  assert.equal(out.readInt16LE(48), -32767);
});

test('toSrt formats times', () => {
  assert.equal(toSrt([{ start: 0, end: 3661.5, text: 'Hola' }]), '1\n00:00:00,000 --> 01:01:01,500\nHola\n');
});

test('speak joins chunks with pauses and writes matching subtitles', async () => {
  const dir = await tmp();
  const output = join(dir, 'out.wav');
  const srt = join(dir, 'out.srt');
  const seen = [];
  const text = 'Esta es una frase de prueba bastante larga para ocupar un subtítulo entero. '.repeat(2);
  const result = await speak({ text, output, srt, pause: 0.5, synth: fake(seen) });
  assert.equal(result.chunks, seen.length);
  assert.equal(result.chunks, 2);
  assert.equal(result.seconds, 0.7);
  assert.equal((await readFile(output)).length, 44 + 700 * 2);
  assert.match(await readFile(srt, 'utf8'), /00:00:00,600 --> 00:00:00,700/);
});

test('speak rejects empty text, bad speed and bad pause', async () => {
  await assert.rejects(speak({ text: ' ', output: 'x.wav', synth: fake() }), /no text/);
  await assert.rejects(speak({ text: 'hola', output: 'x.wav', speed: NaN, synth: fake() }), /speed/);
  await assert.rejects(speak({ text: 'hola', output: 'x.wav', pause: -1, synth: fake() }), /pause/);
});

test('splitText ends sentences at blank lines, not at abbreviations', () => {
  assert.deepEqual(splitText('El Sr. García vio a J. K. ayer. Adiós.'), ['El Sr. García vio a J. K. ayer.', 'Adiós.']);
  assert.deepEqual(splitText('Mi título\r\n\r\nEl texto'), ['Mi título', 'El texto']);
  assert.deepEqual(splitText('1. Primero.'), ['1. Primero.']);
});

test('splitText does not pause inside common English and German abbreviations', () => {
  for (const sentence of ['Use fruit, e.g. apples.', 'Cats vs. dogs, i.e. pets.', 'Das ist z.B. gut.', 'See fig. 3 now.']) {
    assert.deepEqual(splitText(sentence), [sentence]);
  }
});

test('splitText cuts a long sentence after a comma', () => {
  assert.deepEqual(splitText('uno dos tres cuatro, cinco seis siete', 25), ['uno dos tres cuatro,', 'cinco seis siete']);
});

test('stripMarkdown separates list items and drops link definitions and ~~~ blocks', () => {
  const md = '## Compra\n\n- leche\n- pan\n\n| a | b |\n|---|---|\n| c | d |\n\n[ref]: http://a.com\n~~~\nno()\n~~~\nVer [esto][ref].';
  assert.deepEqual(splitText(stripMarkdown(md)), ['Compra.', 'leche', 'pan', 'a b', 'c d', 'Ver esto.']);
});

test('decodeText reads UTF-8 and UTF-16 and rejects other encodings', () => {
  assert.equal(decodeText(Buffer.from('\uFEFFañ')), 'añ');
  assert.equal(decodeText(Buffer.from('\uFEFFañ', 'utf16le')), 'añ');
  assert.throws(() => decodeText(Buffer.from('añ', 'latin1')), /UTF-8/);
});

test('subtitles do not change the audio and long sentences get timed cues', async () => {
  const dir = await tmp();
  const text = 'palabra '.repeat(20).trim() + '.';
  const plain = [];
  const subbed = [];
  await speak({ text, output: join(dir, 'a', 'uno.wav'), synth: fake(plain) });
  await speak({ text, output: join(dir, 'dos.wav'), srt: join(dir, 'b', 'dos.srt'), synth: fake(subbed) });
  assert.deepEqual(subbed, plain);
  const srt = await readFile(join(dir, 'b', 'dos.srt'), 'utf8');
  assert.match(srt, /^1\n00:00:00,000 --> (\S+)\n[\s\S]+2\n\1 --> 00:00:00,100\n/);
});

test('createSynth explains an incomplete voice folder', async () => {
  await assert.rejects(createSynth(await tmp()), /incomplete/);
});

test('the CLI never overwrites the input text', async () => {
  const cli = fileURLToPath(new URL('../bin/voz-local.js', import.meta.url));
  const file = join(await tmp(), 'guion.txt');
  await writeFile(file, 'importante');
  for (const args of [['-o', file], ['-o', `${file}.wav`, '--srt', file]]) {
    await assert.rejects(promisify(execFile)(process.execPath, [cli, '-f', file, ...args]), /input text/);
  }
  assert.equal(await readFile(file, 'utf8'), 'importante');
});

test('a voice of your own is checked and nothing is downloaded', async () => {
  const modelDir = await tmp();
  await writeFile(join(modelDir, 'a.onnx'), '');
  await writeFile(join(modelDir, 'b.onnx'), '');
  await writeFile(join(modelDir, 'tokens.txt'), '');
  await writeFile(join(modelDir, 'espeak-ng-data'), '');
  await assert.rejects(speak({ text: 'hola', output: join(modelDir, 'x.wav'), voice: 'no-such-voice', modelDir }), /several \.onnx/);
});

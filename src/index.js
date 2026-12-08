// voz-local: offline text-to-speech on top of sherpa-onnx and Piper voices.
// One dependency (the official sherpa-onnx library). Requires Node.js 18+ and the system `tar`.

import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { VOICES } from './voices.js';

export { VOICES };
const run = promisify(execFile);
const RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models';
const PIPER_NAME = /^[a-z]{2}_[A-Z]{2}-[A-Za-z0-9_]+-(x_low|low|medium|high)$/;

export const homeDir = () => process.env.VOZ_LOCAL_HOME || join(homedir(), '.voz-local');

/** A catalog id (es-es) or any Piper voice name (fr_FR-tom-medium). */
export function resolveVoice(voice) {
  if (Object.hasOwn(VOICES, voice)) return VOICES[voice];
  if (PIPER_NAME.test(voice)) return { model: `vits-piper-${voice}`, speaker: 0 };
  throw new Error(`unknown voice: ${voice} (see "voz-local voices")`);
}

// A dot after one of these (or after an initial, or a list number) does not end a sentence.
const NOT_AN_END = /(?:(?:^|[\s(¿¡"«])(?:Sr|Sra|Srta|Dr|Dra|Dña|Prof|Ud|Uds|Av|Avda|núm|pág|aprox|p|ej|Mr|Mrs|Ms|St|e\.g|i\.e|vs|fig|bzw|z\.B|d\.h|\p{Lu})|^\d{1,3})\.$/u;

// Cut a long sentence after a comma if there is a late one, else between words.
function wrap(sentence, max) {
  const out = [];
  let rest = sentence;
  while (rest.length > max) {
    const head = rest.slice(0, max + 1);
    let cut = Math.max(...[', ', '; ', ': '].map((mark) => head.lastIndexOf(mark))) + 1;
    if (cut <= max / 2) cut = head.lastIndexOf(' ');
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** One chunk per sentence, none longer than `max`. A blank line also ends a sentence. */
export function splitText(text, max = 400) {
  const chunks = [];
  for (const paragraph of text.split(/\n\s*\n/)) {
    const pieces = paragraph.replace(/\s+/g, ' ').trim().match(/.+?(?:[.!?…]+["»”')\]]*(?=\s|$)|$)/g) || [];
    let sentence = '';
    for (const piece of pieces) {
      sentence = `${sentence} ${piece.trim()}`.trim();
      if (NOT_AN_END.test(sentence)) continue;
      chunks.push(...wrap(sentence, max));
      sentence = '';
    }
    chunks.push(...wrap(sentence, max));
  }
  // Chunks with nothing to pronounce ("...", "---") would produce empty audio.
  return chunks.filter((c) => /[\p{L}\p{N}]/u.test(c));
}

/** Text from a file: UTF-8, or the UTF-16 that Windows PowerShell writes. */
export function decodeText(buffer) {
  const utf16 = buffer[0] === 0xff && buffer[1] === 0xfe;
  try {
    return new TextDecoder(utf16 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new Error('the text is not UTF-8: save it as UTF-8 and try again');
  }
}

/** Keep the words of a Markdown document and drop its markup. */
export function stripMarkdown(md) {
  return md
    .replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    .replace(/(```|~~~)[\s\S]*?\1/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^[ \t]*\[[^\]]+\]:[ \t]+\S+.*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/^\s*#{1,6}\s+(.*?)[ \t#]*$/gm, (_, title) => (/[.!?…:]$/.test(title) ? title : `${title}.`))
    .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, ' ')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    // Each list item and table row becomes its own sentence.
    .replace(/^[ \t]*(?:[-*+]|\d+\.)[ \t]+/gm, '\n')
    .replace(/^[ \t]*\|/gm, '\n|')
    .replace(/[*`~|]+/g, ' ')
    .replace(/(^|\s)_+|_+(?=\s|$|[.,;:!?])/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** 16-bit mono PCM WAV from float samples in [-1, 1]. */
export function encodeWav(samples, sampleRate) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  return buf;
}

/** SubRip subtitles from [{ start, end, text }] (seconds). */
export function toSrt(cues) {
  const time = (seconds) => {
    const ms = Math.round(seconds * 1000);
    const pad = (n, size = 2) => String(n).padStart(size, '0');
    return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
  };
  return cues.map((c, i) => `${i + 1}\n${time(c.start)} --> ${time(c.end)}\n${c.text}\n`).join('\n');
}

/** Download a .tar.bz2 and unpack its top folder into `target`. */
export async function install(url, target, { sha256, log = () => {} } = {}) {
  if (existsSync(target)) return;
  await mkdir(join(target, '..'), { recursive: true });
  const work = await mkdtemp(`${target}.tmp-`);
  try {
    log(`Downloading ${url.split('/').pop()} ...`);
    const offline = (err) => {
      throw new Error(`could not download the voice, check your connection (${err.cause?.code || err.message})`);
    };
    const res = await fetch(url).catch(offline);
    if (res.status === 404) throw new Error(`that voice does not exist: ${url.split('/').pop()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} while downloading ${url}`);
    const hash = createHash('sha256');
    const meter = new Transform({
      transform(piece, _, done) {
        hash.update(piece);
        done(null, piece);
      },
    });
    await pipeline(Readable.fromWeb(res.body), meter, createWriteStream(join(work, 'archive.tar.bz2'))).catch(offline);
    const digest = hash.digest('hex');
    log(`sha256 ${digest}`);
    if (sha256 && digest !== sha256) throw new Error(`wrong sha256 for ${url.split('/').pop()}`);

    // Relative names plus cwd: GNU tar would read "C:" as a remote host.
    await mkdir(join(work, 'out'));
    await run('tar', ['-xjf', '../archive.tar.bz2'], { cwd: join(work, 'out') }).catch((err) => {
      throw new Error(`could not unpack ("tar" with bzip2 support is required): ${(err.stderr || err.message).trim().split('\n')[0]}`);
    });
    const [top] = await readdir(join(work, 'out'));
    // Renaming at the end means an interrupted install is never taken as complete.
    await rename(join(work, 'out', top), target).catch((err) => {
      // Another process finished the same install first.
      if (!existsSync(target)) throw err;
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

/** Make sure a voice is on disk. Returns its folder. */
export async function setup(voice = 'es-es', { home = homeDir(), log } = {}) {
  const { model, sha256 } = resolveVoice(voice);
  const modelDir = join(home, 'voices', model);
  await install(`${RELEASES}/${model}.tar.bz2`, modelDir, { sha256, log });
  return modelDir;
}

// espeak-ng cannot open paths with accents on Windows, so the engine only receives
// names relative to the voice folder. Safe because its calls are synchronous.
function inDir(dir, fn) {
  const before = process.cwd();
  process.chdir(dir);
  try {
    return fn();
  } finally {
    process.chdir(before);
  }
}

/** Load a voice and return a function that turns text into { samples, sampleRate }. */
export async function createSynth(modelDir, { speaker = 0, speed = 1 } = {}) {
  const files = await readdir(modelDir);
  const [model, extra] = files.filter((f) => f.endsWith('.onnx'));
  if (!model || !files.includes('tokens.txt') || !files.includes('espeak-ng-data')) {
    throw new Error(`incomplete voice in ${modelDir}: it needs one .onnx, tokens.txt and espeak-ng-data`);
  }
  if (extra) throw new Error(`several .onnx files in ${modelDir}: keep only one`);
  let sherpa;
  try {
    sherpa = createRequire(import.meta.url)('sherpa-onnx-node');
  } catch (err) {
    throw new Error(`could not load sherpa-onnx (did you run "npm install"?): ${err.message.split('\n')[0]}`);
  }
  const config = {
    model: {
      vits: {
        model,
        tokens: 'tokens.txt',
        dataDir: 'espeak-ng-data',
      },
      numThreads: 2,
    },
    maxNumSentences: 1,
  };
  const tts = inDir(modelDir, () => new sherpa.OfflineTts(config));
  const speakers = tts.numSpeakers || 1;
  if (!(Number.isInteger(speaker) && speaker >= 0 && speaker < speakers)) {
    throw new Error(`this voice has ${speakers} speaker(s): use --speaker from 0 to ${speakers - 1}`);
  }
  return (text) => inDir(modelDir, () => tts.generate({ text, sid: speaker, speed }));
}

/**
 * Speak `text` into the WAV file `output`. With `srt`, also write subtitles.
 * Returns { chunks, seconds }.
 */
export async function speak({ text, output, voice = 'es-es', speed = 1, speaker, pause = 0.25, srt, modelDir, home, log, synth }) {
  const chunks = splitText(text || '');
  if (!chunks.length) throw new Error('there is no text to read');
  if (!(speed >= 0.5 && speed <= 2)) throw new Error('speed must be between 0.5 and 2');
  if (!(pause >= 0 && pause <= 10)) throw new Error('pause must be between 0 and 10 seconds');
  // Fail on a bad destination before spending time on the audio.
  for (const file of [output, srt]) if (file) await mkdir(dirname(file), { recursive: true });
  if (!synth) {
    // `modelDir` is a Piper/VITS voice of your own: nothing is downloaded.
    const preset = modelDir ? {} : resolveVoice(voice);
    const dir = modelDir || (await setup(voice, { home, log }));
    synth = await createSynth(dir, { speaker: speaker ?? preset.speaker ?? 0, speed });
  }

  const parts = [];
  const cues = [];
  let rate;
  let length = 0;
  for (const chunk of chunks) {
    const { samples, sampleRate } = synth(chunk);
    rate ??= sampleRate;
    if (parts.length) {
      const silence = new Float32Array(Math.round(rate * pause));
      parts.push(silence);
      length += silence.length;
    }
    if (srt) {
      // Long sentences get several cues, timed by their share of the characters.
      const lines = wrap(chunk, 84);
      const letters = lines.reduce((sum, line) => sum + line.length, 0);
      let done = 0;
      for (const line of lines) {
        const start = (length + (samples.length * done) / letters) / rate;
        done += line.length;
        cues.push({ start, end: (length + (samples.length * done) / letters) / rate, text: line });
      }
    }
    parts.push(samples);
    length += samples.length;
  }
  const all = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    all.set(part, offset);
    offset += part.length;
  }
  await writeFile(output, encodeWav(all, rate));
  if (srt) await writeFile(srt, toSrt(cues));
  return { chunks: chunks.length, seconds: length / rate };
}

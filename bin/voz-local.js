#!/usr/bin/env node
import { statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { decodeText, setup, speak, stripMarkdown, VOICES } from '../src/index.js';

const HELP = `Usage:
  voz-local "Hello, world" -v en-us-female -o hello.wav   Turn text into audio
  voz-local -f script.md -o script.wav                    Read a .txt or .md file
  voz-local voices [en]                                   List voices (of one language)
  voz-local setup -v es-es-female                         Download a voice without speaking

Options:
  -o, --out <file>      WAV output (default: speech.wav)
  -f, --file <file>     UTF-8 text ("-" for standard input)
  -v, --voice <voice>   Catalog voice or Piper name (default: es-es)
  -s, --speed <n>       Speed from 0.5 to 2 (default: 1)
      --speaker <n>     Speaker number, for voices with several
      --pause <sec>     Silence between sentences (default: 0.25)
      --srt <file>      Also save subtitles
      --model-dir <dir> Use your own voice (.onnx, tokens.txt, espeak-ng-data)
  -h, --help            Show this help
`;

async function readStdin() {
  const parts = [];
  for await (const part of process.stdin) parts.push(part);
  return decodeText(Buffer.concat(parts));
}

// Same file, even if written differently (links, upper case on Windows and macOS).
function identity(file) {
  try {
    const { dev, ino } = statSync(file, { bigint: true });
    return `${dev}:${ino}`;
  } catch {
    return resolve(file);
  }
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string', short: 'o', default: 'speech.wav' },
      file: { type: 'string', short: 'f' },
      voice: { type: 'string', short: 'v', default: 'es-es' },
      speed: { type: 'string', short: 's', default: '1' },
      speaker: { type: 'string' },
      pause: { type: 'string', default: '0.25' },
      srt: { type: 'string' },
      'model-dir': { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const log = (message) => console.error(message);

  if (values.help) {
    process.stdout.write(HELP);
  } else if (positionals[0] === 'voices' && positionals.length <= 2) {
    const lang = positionals[1] || '';
    const found = Object.entries(VOICES).filter(([id]) => id.startsWith(lang));
    if (!found.length) throw new Error(`no voices for "${lang}" (languages: es, en, fr, de, it, pt, ca)`);
    for (const [id, v] of found) {
      const who = `${v.label}${v.gender ? `, ${v.gender}` : ''}`;
      console.log(`${id.padEnd(14)} ${who.padEnd(38)} ${v.license}${v.note ? ` (${v.note})` : ''}`);
    }
  } else if (positionals[0] === 'setup' && positionals.length === 1) {
    await setup(values.voice, { log });
    log('Done.');
  } else {
    let text = positionals.join(' ');
    if (values.file) {
      const inputs = values.file === '-' ? [] : [identity(values.file)];
      for (const file of [values.out, values.srt]) {
        if (file && inputs.includes(identity(file))) throw new Error(`${file} is your input text: choose another output name`);
      }
      text = values.file === '-' ? await readStdin() : decodeText(await readFile(values.file));
      if (/\.(md|markdown)$/i.test(values.file)) text = stripMarkdown(text);
    }
    if (values.srt && identity(values.srt) === identity(values.out)) throw new Error('audio and subtitles cannot be the same file');
    if (!text.trim()) {
      process.stdout.write(HELP);
      process.exit(1);
    }
    const { seconds } = await speak({
      text,
      output: values.out,
      voice: values.voice,
      speed: Number(values.speed),
      speaker: values.speaker === undefined ? undefined : Number(values.speaker),
      pause: Number(values.pause),
      srt: values.srt,
      modelDir: values['model-dir'],
      log,
    });
    log(`Audio saved to ${values.out} (${seconds.toFixed(1)} s)`);
    if (values.srt) log(`Subtitles saved to ${values.srt}`);
  }
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exit(1);
}

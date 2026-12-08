# voz-local

[![test](https://github.com/CONECTAMANNY/voz-local/actions/workflows/test.yml/badge.svg)](https://github.com/CONECTAMANNY/voz-local/actions/workflows/test.yml)

**Free offline text-to-speech for Spanish, English and 5 more languages.** One command, male and female voices, SRT subtitles. No cloud, no API key. Built on [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and [Piper](https://github.com/rhasspy/piper) voices.

```bash
npm install -g github:CONECTAMANNY/voz-local
voz-local "Hello, this is running on my own computer" -v en-us-female -o hello.wav
```

The first time you use a voice it is downloaded (60 to 120 MB). After that it works offline and your text never leaves your machine.

To try it without installing: `npx github:CONECTAMANNY/voz-local "Hello" -v en-us-male -o hello.wav` (this needs a connection every time).

## Features

- 18 ready voices: Spanish (Spain, Mexico, Argentina), English, Portuguese, German and French with male and female voices, plus Italian and Catalan
- Any other Piper voice by name, for example `-v fr_FR-tom-medium`
- Reads Markdown files without pronouncing the syntax
- Writes `.srt` subtitles sentence by sentence (timing inside long sentences is approximate)
- Long texts are split into sentences and joined into a single WAV
- Checks the sha256 of every catalog voice
- Works with folders that have accented names
- Ships a `SKILL.md` so AI agents can use it

## Usage

```bash
voz-local "Buenos días a todos" -v es-es-female -o greeting.wav
voz-local -f script.md -v en-gb-female -o script.wav --srt script.srt
voz-local "Good morning" -v en-us-male -s 1.1 -o morning.wav
voz-local voices es
```

| Option | Description |
| --- | --- |
| `-o, --out` | WAV output file (default `speech.wav`) |
| `-f, --file` | UTF-8 text or Markdown (`-` for standard input) |
| `-v, --voice` | Catalog voice or Piper name (default `es-es`, Spanish) |
| `-s, --speed` | Speed from 0.5 to 2 |
| `--srt` | Also save subtitles |
| `--pause` | Seconds of silence between sentences (default 0.25) |
| `--speaker` | Speaker number, for voices with several |
| `--model-dir` | Folder with your own voice (`.onnx`, `tokens.txt`, `espeak-ng-data`) |

## Voices

| Voice | Language | Gender | Dataset licence | Commercial use |
| --- | --- | --- | --- | --- |
| `es-es` | Spanish (Spain) | male | CC0 | ⚠️ lessac base: research only |
| `es-es-female` | Spanish (Spain) | female | CC BY 3.0 | ⚠️ lessac base: research only |
| `es-es-male` | Spanish (Spain), second voice | male | CC BY 3.0 | ⚠️ lessac base: research only |
| `es-ar-female` | Spanish (Argentina) | female | CC BY-SA 4.0 | ⚠️ lessac base: research only |
| `es-mx-male` | Spanish (Mexico) | male | Unlicense | ⚠️ derived from davefx, itself from lessac: research only |
| `en-us-female` | English (US) | female | public domain | ✔️ |
| `en-us-male` | English (US) | male | public domain | ✔️ |
| `en-gb-female` | English (UK) | female | public domain | ✔️ |
| `fr-fr-female` | French | female | CC BY 4.0 | ⚠️ lessac base: research only |
| `fr-fr-male` | French | male | CC BY-SA 4.0 | ⚠️ lessac base: research only |
| `de-de-female` | German | female | CC0 | ⚠️ ryan base: check before commercial use |
| `de-de-male` | German | male | CC0 | ⚠️ lessac base: research only |
| `it-it-female` | Italian | female | see dataset page | ⚠️ lessac base: research only |
| `pt-br-female` | Portuguese (Brazil) | female | CC BY-NC-SA 4.0 | ❌ non-commercial use only |
| `pt-br-male` | Portuguese (Brazil) | male | CC0 | ⚠️ lessac base: research only |
| `pt-pt-female` | Portuguese (Portugal) | female | CC BY-NC-SA 4.0 | ❌ non-commercial use only |
| `pt-pt-male` | Portuguese (Portugal) | male | CC0 | ⚠️ lessac base: research only |
| `ca-es-female` | Catalan | female | CC BY-SA 3.0 ES | ⚠️ lessac base: research only |

❌ = its licence forbids commercial use. ⚠️ = the voice was fine-tuned from one with restrictions; do not use it commercially without checking. ✔️ = its model card names no restricted base (check it anyway).

## Requirements

- Node.js 18 or later, `git` (to install from GitHub) and `tar` with bzip2 support
- Linux x64, macOS or Windows x64 (tested on every change)

## Licences

The code in this repository is MIT. The engine and the voices are **not** part of it: they are downloaded from the official sherpa-onnx releases and have their own licences.

Each voice's licence is in the table above and in the `MODEL_CARD` downloaded with it. The *lessac* voice, the base of many others, has [research-only data](https://www.cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html). The engine also uses espeak-ng data (GPL).

## Troubleshooting

- If a download ends up broken, delete that voice's folder in `~/.voz-local/voices`.
- To change the download folder, set `VOZ_LOCAL_HOME`.
- To uninstall, run `npm uninstall -g voz-local` and delete `~/.voz-local`.

## Credits

The idea comes from the `sherpa-onnx-tts` skill of [OpenClaw](https://github.com/openclaw/openclaw). The code in this repository was written from scratch.

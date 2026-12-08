---
name: voz-local
description: Turns text into WAV audio in Spanish, English and other languages on the local computer, without sending the text to the cloud. Use it when asked to read aloud, narrate a text or create an offline voice-over.
---

# voz-local

Before the first use, run `npm install` in `{baseDir}`.

```bash
node {baseDir}/bin/voz-local.js "Text you want to hear" -v en-us-female -o out.wav
node {baseDir}/bin/voz-local.js -f script.md -v es-es-female -o script.wav --srt script.srt
node {baseDir}/bin/voz-local.js voices
```

- Pick a voice that matches the language of the text (`voices` shows language, gender and licence). The default is Spanish (`es-es`).
- Before any commercial use, warn about the restrictions of the chosen voice.
- For long texts use `-f`; they are split and joined automatically.
- The first use of a voice downloads it to `~/.voz-local` (often more than 60 MB). Tell the user first.
- After that it works offline.

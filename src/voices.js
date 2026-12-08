// Voice catalog. `gender` is the one given by the voice's name or speaker map.
// Any other Piper voice also works by its full name, e.g. fr_FR-gilles-low.
// `license` is the one of the training data and `note` the restriction of the base
// model, both as written in the MODEL_CARD or README shipped with each voice.
const MODELS = {
  'es_ES-davefx-medium': {
    sha256: 'a3f6beb54a9cb893279f72978a22f807a4d9fc9c7848157b524d5cc7b7f58b22',
    license: 'CC0',
    note: 'lessac base: research only',
  },
  'es_ES-sharvard-medium': {
    sha256: 'b30a7a83df0518f0ee1c7039506648cade99f1f9b498fc49ed2ced2e2536bb5a',
    license: 'CC BY 3.0',
    note: 'lessac base: research only',
  },
  'es_AR-daniela-high': {
    sha256: '71cbf6b7f646ab74f3c51336151abef41e6c54467ac929ffdb19ed706a07dd7b',
    license: 'CC BY-SA 4.0',
    note: 'lessac base: research only',
  },
  'es_MX-ald-medium': {
    sha256: 'c60cf7bc853eb01a875fba0756523fecf9d9f46c763b19785d223fc981fb4fb6',
    license: 'Unlicense',
    note: 'derived from davefx, itself from lessac: research only',
  },
  'en_US-ljspeech-medium': {
    sha256: '3dfb4b759d8be032a4903a9538d128b0fda2a06ab1de6cbc2d93a97e2dd83dba',
    license: 'public domain',
    note: '',
  },
  'en_US-norman-medium': {
    sha256: '1f32065d480abe9abc7c7f91442125d0b34c1cc065d1e600466cac408eabf3b8',
    license: 'public domain',
    note: '',
  },
  'en_GB-cori-medium': {
    sha256: '49c9a5361bbdd95d7ca9687c4de11e5908481f65e7c7c368960df79949fdac2b',
    license: 'public domain',
    note: '',
  },
  'fr_FR-siwis-medium': {
    sha256: '375909aa30842b3a4efa10b1beb1d761af792960ae6873b4d53889f96c66195b',
    license: 'CC BY 4.0',
    note: 'lessac base: research only',
  },
  'fr_FR-upmc-medium': {
    sha256: 'e9830a331a16f6cc5ef3116a287065e015d3495c3f56b974889a266da7f89a7f',
    license: 'CC BY-SA 4.0',
    note: 'lessac base: research only',
  },
  'pt_BR-dii-high': {
    sha256: '76bdf009bb29e69b12336de833d0d219ffa558f4281330eb141e4a0569c108a2',
    license: 'CC BY-NC-SA 4.0',
    note: 'non-commercial use only',
  },
  'pt_PT-dii-high': {
    sha256: 'd0859dd3e4fac69aac33a3e58958d56cd4a8721446d597e21734a7048b977225',
    license: 'CC BY-NC-SA 4.0',
    note: 'non-commercial use only',
  },
  'de_DE-kerstin-low': {
    sha256: '4bfe121d5f690a3b87acecd7ae1e70b48f4589ce6ae9f45a1809e6eb19fad97b',
    license: 'CC0',
    note: 'ryan base: check before commercial use',
  },
  'de_DE-thorsten-medium': {
    sha256: '50487d9c95fdf2191f31d2588569381063ba1591dcd4c7d4bdd30f12b2191714',
    license: 'CC0',
    note: 'lessac base: research only',
  },
  'it_IT-paola-medium': {
    sha256: '7541f75778afa164e44e34baaef63befad7698595df26a95ca944b63ef1a16b4',
    license: 'see dataset page',
    note: 'lessac base: research only',
  },
  'pt_BR-faber-medium': {
    sha256: '7add3f923ad6bc25ca8a192805fd1a64d1b3893e4611c4a9719545a825039a83',
    license: 'CC0',
    note: 'lessac base: research only',
  },
  'pt_PT-tugao-medium': {
    sha256: '6b4f0a7bfc957bef26d6ac0703a8fa1ba659c8ab2df8b294f20206551859070c',
    license: 'CC0',
    note: 'lessac base: research only',
  },
  'ca_ES-upc_ona-medium': {
    sha256: 'b6c50f22e13cfc72ce51c496d22b987adf6704047f6d342968197b4b0b3127a5',
    license: 'CC BY-SA 3.0 ES',
    note: 'lessac base: research only',
  },
};

const voice = (name, label, gender, speaker = 0) => ({ model: `vits-piper-${name}`, label, gender, speaker, ...MODELS[name] });

export const VOICES = {
  'es-es': voice('es_ES-davefx-medium', 'Spanish (Spain)', 'male'),
  'es-es-female': voice('es_ES-sharvard-medium', 'Spanish (Spain)', 'female', 1),
  'es-es-male': voice('es_ES-sharvard-medium', 'Spanish (Spain), second voice', 'male', 0),
  'es-ar-female': voice('es_AR-daniela-high', 'Spanish (Argentina)', 'female'),
  'es-mx-male': voice('es_MX-ald-medium', 'Spanish (Mexico)', 'male'),
  'en-us-female': voice('en_US-ljspeech-medium', 'English (US)', 'female'),
  'en-us-male': voice('en_US-norman-medium', 'English (US)', 'male'),
  'en-gb-female': voice('en_GB-cori-medium', 'English (UK)', 'female'),
  'fr-fr-female': voice('fr_FR-siwis-medium', 'French', 'female'),
  'fr-fr-male': voice('fr_FR-upmc-medium', 'French', 'male', 1),
  'de-de-female': voice('de_DE-kerstin-low', 'German', 'female'),
  'de-de-male': voice('de_DE-thorsten-medium', 'German', 'male'),
  'it-it-female': voice('it_IT-paola-medium', 'Italian', 'female'),
  'pt-br-female': voice('pt_BR-dii-high', 'Portuguese (Brazil)', 'female'),
  'pt-br-male': voice('pt_BR-faber-medium', 'Portuguese (Brazil)', 'male'),
  'pt-pt-female': voice('pt_PT-dii-high', 'Portuguese (Portugal)', 'female'),
  'pt-pt-male': voice('pt_PT-tugao-medium', 'Portuguese (Portugal)', 'male'),
  'ca-es-female': voice('ca_ES-upc_ona-medium', 'Catalan', 'female'),
};

/* lang.js – full */
let BIP39_WORDS = [];   // writable placeholder

const LANG_MAP = {
  en: 'words_en.js',
  it: 'words_it.js',
  sp: 'words_sp.js',
  pt: 'words_pt.js',
  jp: 'words_jp.js'
};

let currentWordListScript = null;
let seedGenerated = false;

function initLangSelect() {
  const select = document.getElementById('langSelect');
  Object.entries(LANG_MAP).forEach(([code, file]) => {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = code.toUpperCase();
    select.appendChild(opt);
  });
  select.addEventListener('change', e => loadLanguage(e.target.value));
}

function loadLanguage(langCode) {
  const src = LANG_MAP[langCode];
  if (!src) return;

  if (currentWordListScript) currentWordListScript.remove();

  const s = document.createElement('script');
  s.src = src;
  s.onload = async () => { await initAfterLanguageLoaded(); };
  s.onerror = () => console.error(`Failed to load ${src}`);
  document.head.appendChild(s);
  currentWordListScript = s;
}

async function initAfterLanguageLoaded() {
  if (!seedGenerated) {
    pageSeed = await generateValid12WordMnemonic(); // from grid.js
    seedGenerated = true;
  }
  regenerateFromSeed();
  switchMode("front");
  const seedBox = document.getElementById('seedInput');
  if (seedBox) seedBox.value = pageSeed;
}

function loadDefaultLanguage() {
  const DEFAULT_LANG = 'en';
  const select = document.getElementById('langSelect');
  if (!select) return;
  select.value = DEFAULT_LANG;
  loadLanguage(DEFAULT_LANG);
}

window.addEventListener('DOMContentLoaded', () => {
  initLangSelect();
  loadDefaultLanguage();   // triggers everything
});

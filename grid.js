/* ----------  mapping of target lengths to CS and thresholds  --------- */
const TARGET_MAP = {
  12: { ENT: 128, CS: 4 },
  15: { ENT: 160, CS: 5 },
  18: { ENT: 192, CS: 6 },
  21: { ENT: 224, CS: 7 },
  24: { ENT: 256, CS: 8 }
};

/* the length of a full mnemonic that is one word longer than the current selection */
const THRESHOLD_TO_TARGET = {
  11: 12,
  14: 15,
  17: 18,
  20: 21,
  23: 24
};


// ------------------ Shuffle Functions ------------------

function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    // Apply XOR, multiply, and rotate left 13 bits – exactly as in Python
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);   // ROTL13
  }
  return function() {
    h ^= (h >>> 16);
    h = Math.imul(h, 2246822507);
    h ^= (h >>> 13);
    h = Math.imul(h, 3266489909);
    h ^= (h >>> 16);
    return h >>> 0;
  };
}

function shuffleWords(seed) {
  const rand = xmur3(seed);
  const arr = BIP39_WORDS.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand() % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function columnOffset(mode) {
  switch (mode) {
    case 'left':   return 0;   // first 16 columns
    case 'right':  return 16;  // last 16 columns
    default:       return 8;   // middle slice (cols 8‑23)
  }
}

function columnOffsetForMode(mode) {
  switch (mode) {
    case 'left':   return 0;   // first 16 columns
    case 'right':  return 16;  // last 16 columns
    default:       return 8;   // middle slice (cols 8‑23)
  }
}

/* ----------  keep the button ids as frontBtn/backBtn/mixBtn ---------------- */
function switchMode(mode) {
  currentMode = mode;                     // mode is now “front”, “back” or “mix”

  document.querySelectorAll('#controls button').forEach(btn => btn.classList.remove('active'));
  const btnEl = document.getElementById(mode + 'Btn');
  if (btnEl) btnEl.classList.add('active');

  renderGrid();
}

// ------------------ Checksum funcs -------------------
function bitsToBytes(binStr) {
  const padded = binStr.padStart(Math.ceil(binStr.length/8)*8, "0");
  const bytes = [];
  for (let i=0; i<padded.length; i+=8)
    bytes.push(parseInt(padded.slice(i,i+8),2));
  return new Uint8Array(bytes);
}

function to11Bits(n) {
  return n.toString(2).padStart(11, "0");
}

async function sha256Bits(binStr) {
  const bytes = bitsToBytes(binStr);            // ← use our helper
  const hash   = await crypto.subtle.digest("SHA-256", bytes);
  const hashBytes = new Uint8Array(hash);

  return Array.from(hashBytes)
    .map(b => b.toString(2).padStart(8, "0"))
    .join("");
}

function highlightFinalCandidates(finalWords) {
    document.querySelectorAll(".cell").forEach(cell => {
        const w = cell.dataset.word;
        if (finalWords.includes(w)) {
            cell.classList.add("candidate-final");
        } else {
            cell.classList.remove("candidate-final");
        }
    });
}

async function computeFinalWords(selectedGlobal) {
  if (selectedGlobal.length === 0) return [];

  const bitChunks = selectedGlobal.map(i => {
    const canonicalIndex = PERMUTED_TO_CANONICAL[i];
    return to11Bits(canonicalIndex);
  });

  const bitsSoFar = bitChunks.join("");

  const neededBits = 256 - bitsSoFar.length;
  if (neededBits !== 3) return [];

  const finalWords = [];

  for (let x = 0; x < 8; x++) {
    const entropyBits = bitsSoFar + x.toString(2).padStart(3, "0");
    const checksumBits = (await sha256Bits(entropyBits)).slice(0, 8);
    const final11 = x.toString(2).padStart(3, "0") + checksumBits;
    const finalIndex = parseInt(final11, 2);
    finalWords.push(BIP39_WORDS[finalIndex]);
  }
  
  return finalWords;
}

async function generateValid12WordMnemonic() {
  // 1. Generate 128 bits of entropy
  const entropy = new Uint8Array(16);
  crypto.getRandomValues(entropy);

  // Convert entropy to binary string
  const entropyBits = Array.from(entropy)
    .map(b => b.toString(2).padStart(8, "0"))
    .join("");

  // 2. Compute checksum (first 4 bits of SHA-256(entropy))
  const hash = await crypto.subtle.digest("SHA-256", entropy);
  const hashBytes = new Uint8Array(hash);
  const hashBits = Array.from(hashBytes)
    .map(b => b.toString(2).padStart(8, "0"))
    .join("");

  const checksumBits = hashBits.slice(0, 4);

  // 3. Combine entropy + checksum
  const fullBits = entropyBits + checksumBits;

  // 4. Split into 12 × 11-bit chunks
  const words = [];
  for (let i = 0; i < 12; i++) {
    const chunk = fullBits.slice(i * 11, i * 11 + 11);
    const idx = parseInt(chunk, 2);
    words.push(BIP39_WORDS[idx]);
  }

  return words.join(" ");
}


async function computeCandidates(selectedGlobal, targetLen) {
  const mapEntry = TARGET_MAP[targetLen];
  if (!mapEntry) return [];

  const { CS } = TARGET_MAP[targetLen];

  // bits that are already fixed by the chosen words
  const bitsSoFar = selectedGlobal
    .map(i => to11Bits(PERMUTED_TO_CANONICAL[i]))
    .join("");

  const finals = [];

  for (let idx = 0; idx < 2048; idx++) {
    const wordBits   = to11Bits(idx);           // 11‑bit string
    const entropyPart = wordBits.slice(0, 11 - CS); // high bits = remaining entropy
    const checksum   = wordBits.slice(11 - CS);     // low bits = checksum

    // candidate entropy (ENT bits only)
    const entropyCandidate = bitsSoFar + entropyPart;

    const hashFull  = await sha256Bits(entropyCandidate);
    const hashBits  = hashFull.slice(0, CS);

    if (hashBits === checksum) {
      finals.push(BIP39_WORDS[idx]);           // this word is valid
    }
  }

  return finals;   // array of words that satisfy the checksum
}



// ------------------ Page Generation ------------------

let pageSeed = "example-page-seed";

let FULL = [];
let FRONT = [];
let BACK = [];
let MIX = [];

let showIndices = false;                // default – show the real words

const indexOnlyChk = document.getElementById('indexOnlyChk');
indexOnlyChk.addEventListener('change', () => {
  showIndices = indexOnlyChk.checked;
  renderGrid();                          // redraw the whole grid with new mode
});

function regenerateFromSeed() {
  const shuffled = shuffleWords(pageSeed);

  FULL = shuffled.map((word, idx) => ({ word, index: idx }));

  // Map permuted index → canonical BIP39 index
  window.PERMUTED_TO_CANONICAL = {};
  for (let i = 0; i < FULL.length; i++) {
    const w = FULL[i].word;
    const canonicalIndex = BIP39_WORDS.indexOf(w);
    PERMUTED_TO_CANONICAL[i] = canonicalIndex;
  }


  FRONT = FULL.slice(0, 1024);
  BACK  = FULL.slice(1024, 2048);
  MIX   = FULL.slice(512, 1024).concat(FULL.slice(1024, 1536));
}
function formatFinalWords(words) {
  if (!words.length) return "";
  return "Possible final words:\n" + words.join(", ");
}
async function renderSelected() {
  const words = selectedGlobal.map(i => FULL[i].word);

const finals = await computeCandidates(selectedGlobal, THRESHOLD_TO_TARGET[selectedGlobal.length] || 0);
highlightFinalCandidates(finals);          // highlight in the grid

// Build the text block
let txt =
  `Global indices (canonical index):\n` +
  selectedGlobal.map(i => `${i} (${PERMUTED_TO_CANONICAL[i]})`).join(", ") + "\n\n" +

  `Words (click order):\n${selectedGlobal.map(i=>FULL[i].word).join(" ")}\n\n` +

  `Count:\n${selectedGlobal.length}\n\n` +

  formatFinalWords(finals);   // ← add this

selectedEl.textContent = txt;
}
function toggleCell(idx, el) {
  const pos = selectedGlobal.indexOf(idx);

  if (pos !== -1) {                 // already selected → deselect
    selectedGlobal.splice(pos, 1);
    el.classList.remove("selected");
  } else {                           // not selected → select
    selectedGlobal.push(idx);        // keep click order
    el.classList.add("selected");
  }

  renderSelected();
}
function setSeed(newSeed) {
  pageSeed = newSeed.trim();
  regenerateFromSeed();
  renderGrid();
}

// ------------------ GLOBAL Selection State ------------------

const selectedGlobal = [];  
let currentMode = "front";

// ------------------ Rendering ------------------

const gridEl = document.getElementById("grid");
const selectedEl = document.getElementById("selected");

function getWords() {
  if (currentMode === "front") return FRONT;
  if (currentMode === "back")  return BACK;
  return MIX;                   // mix / middle
}

function renderGrid() {
  const gridEl = document.getElementById('grid');
  if (!gridEl) throw new Error('#grid element not found');

  gridEl.innerHTML = '';      // clear old cells

  /* Get the *slice* that belongs to this mode */
  const wordsToShow = getWords();   // <‑‑ uses currentMode

  /* We still need the global index for each cell, so we’ll keep
     a counter while iterating. */
  let globalIdx = 0;          // index in FULL (used for data-* attributes)

  for (let r = 0; r < 64; r++) {
    const rowStart = r * 32;               // first word of this row in the full list

    /* Create 16 cells per row – but only from wordsToShow */
    for (let c = 0; c < 16; c++) {
      const idxInFull = rowStart + (currentMode === 'front' ? c
                               : currentMode === 'back'  ? c + 16
                               : c + 8);   // middle slice

      /* Guard against going past the end of FULL */
      if (idxInFull >= FULL.length) break;

      const globalIdx = idxInFull;
      const word = FULL[globalIdx].word;

      const div = document.createElement('div');
      div.className = 'cell';
      div.textContent = showIndices
        ? String(PERMUTED_TO_CANONICAL[globalIdx])
        : word;

      /* store the global index for later use */
      div.dataset.index = globalIdx;
      div.dataset.word  = FULL[globalIdx].word;

      if (selectedGlobal.includes(globalIdx)) div.classList.add('selected');
      div.onclick = () => toggleCell(globalIdx, div);

      gridEl.appendChild(div);
    }
  }

  renderSelected();
}

// ------------------ Button Hooks ------------------

document.getElementById("frontBtn").onclick = () => switchMode("front");
document.getElementById("backBtn").onclick  = () => switchMode("back");
document.getElementById("mixBtn").onclick   = () => switchMode("mix");

document.getElementById("loadSeedBtn").onclick = () => {
  const newSeed = document.getElementById("seedInput").value;
  if (newSeed.length > 0) setSeed(newSeed);
};

document.getElementById("clearBtn").onclick = () => {
  selectedGlobal.length = 0;
  document.querySelectorAll(".cell.selected").forEach(el => {
    el.classList.remove("selected");
  });
  renderGrid();
};



# Border Wallet BIP39 Tools 🔥

Hide your seed in plain sight.

An offline BIP39 entropy grid generator and checksum checker, plus a
Python script that prints the same grid as a one-page PDF with a QR code.

Licensed under the Apache License 2.0. See `LICENSE`.

## What this is — and what it is not

The grid is a way to hide a mnemonic in plain sight.

A seed string is fed into a deterministic shuffle (xmur3) that places
all 2,048 BIP39 words at random positions in a 64 x 32 grid. The user
then picks 12, 15, 18, 21, or 24 words from the grid using a pattern
only they know. The grid itself is the backup.

The seed string shown in the app is the **grid seed, not a wallet
seed**. It regenerates the layout, nothing more. On its own it reveals
nothing about any funds. Do not confuse the two, and do not share
either one.

Everything runs locally in the browser. No words, seeds, or selections
leave your machine.

## Web app

Files: `index.html`, `grid.js`, `lang.js`, `words_*.js`

- Click words to select them, in order. The panel below the grid shows
  the words, their grid indices, and their canonical BIP39 indices.
- At 11, 14, 17, 20, or 23 selected words, the valid final words for a
  12, 15, 18, 21, or 24-word mnemonic are highlighted in yellow and
  listed below the grid. Those are the only words that satisfy the
  BIP39 checksum for the words selected so far.
- Left / Right / Middle switch between the left 16 columns, the right
  16 columns, and the middle 16 columns of the 64 x 32 grid. Selections
  are kept across views.
- Language switches the wordlist (English, Italian, Spanish,
  Portuguese, Japanese). "Show indices instead of words" replaces every
  word with its canonical BIP39 index.

Run it from a local server, not by double-clicking the file — the
checksum checker uses `crypto.subtle`, which needs a secure context:

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

Paste a grid seed, or leave the generated one in place, and click
Load Seed to regenerate the grid from that seed.

## Python PDF printer

File: `egg_grid_qr.py` (needs `english.txt` in the same folder)

```sh
pip install reportlab qrcode[pil]
python3 egg_grid_qr.py "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"
```

This prints the 2,048-word grid on one landscape letter page, first
four letters of each word, with the grid seed as text and as a QR code.
Run without arguments and it will prompt for a seed.

The Python shuffle matches the JavaScript shuffle exactly, so the same
seed produces the same grid in both.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Web app page |
| `grid.js` | Grid rendering, selection, checksum checker |
| `lang.js` | Language loading |
| `words_en.js`, `words_it.js`, `words_sp.js`, `words_pt.js`, `words_jp.js` | BIP39 wordlists (each assigns `BIP39_WORDS`) |
| `egg_grid_qr.py` | PDF grid printer |
| `english.txt` | English BIP39 wordlist, used by the Python script |
| `LICENSE` | Apache License 2.0 |

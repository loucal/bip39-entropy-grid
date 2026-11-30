import sys
import io
from reportlab.lib.pagesizes import letter, landscape
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
import qrcode

def load_bip39_words(path="english.txt"):
    with open(path, "r", encoding="utf-8") as f:
        return [w.strip() for w in f if w.strip()]

class XMUR3:
    def __init__(self, seed):
        h = 1779033703 ^ len(seed)
        for ch in seed:
            h = (h ^ ord(ch)) * 3432918353 & 0xFFFFFFFF
            h = ((h << 13) | (h >> 19)) & 0xFFFFFFFF
        self.h = h

    def __call__(self):
        h = self.h
        h ^= (h >> 16)
        h = (h * 2246822507) & 0xFFFFFFFF
        h ^= (h >> 13)
        h = (h * 3266489909) & 0xFFFFFFFF
        h ^= (h >> 16)
        self.h = h
        return h & 0xFFFFFFFF

def shuffle_words(seed, words):
    r = XMUR3(seed)
    arr = list(words)
    for i in range(len(arr)-1, 0, -1):
        j = r() % (i+1)
        arr[i], arr[j] = arr[j], arr[i]
    return arr

def generate_2048_onepage(seed, output="egg-grid-2048-onepage.pdf"):
    words = load_bip39_words()
    shuffled = shuffle_words(seed, words)
    grid_words = shuffled[:2048]

    # QR generation
    qr = qrcode.QRCode(
        version=2,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=3,
        border=1,
    )
    qr.add_data(seed)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="black", back_color="white")

    qr_buffer = io.BytesIO()
    qr_img.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)
    qr_reader = ImageReader(qr_buffer)

    # PDF setup
    page = landscape(letter)
    c = canvas.Canvas(output, pagesize=page)
    width, height = page

    cols = 32
    rows = 64

    qr_size = 35
    margin_x = 40
    margin_bottom = 20

    # ⭐ SHIFT EVERYTHING DOWN BY 20px
    shift = 20

    # QR at top-right (shifted down)
    qr_x = width - margin_x - qr_size
    qr_y = height - qr_size - shift
    c.drawImage(qr_reader, qr_x, qr_y, qr_size, qr_size)

    # mnemonic to the LEFT of QR (shifted down)
    c.setFont("Courier", 10)
    mnemonic_y = height - 10 - shift
    c.drawString(margin_x, mnemonic_y, seed)

    # grid starts directly under QR band (shifted down)
    grid_top_y = qr_y - 4   # reduced padding

    usable_height = grid_top_y - margin_bottom
    cell_h = usable_height / rows
    cell_w = (width - 2 * margin_x) / cols

    c.setFont("Courier", 6)
    idx = 0

    for r in range(rows):
        for col in range(cols):
            word = grid_words[idx][:4]
            idx += 1

            x = margin_x + col * cell_w
            y = grid_top_y - r * cell_h

            c.rect(x, y - cell_h, cell_w, cell_h)

            text_width = c.stringWidth(word, "Courier", 6)
            text_x = x + (cell_w - text_width) / 2
            text_y = y - (cell_h * 0.65)

            c.drawString(text_x, text_y, word)

    c.save()
    print("Wrote:", output)

# CLI
if __name__ == "__main__":
    if len(sys.argv) > 1:
        seed = " ".join(sys.argv[1:])
    else:
        seed = input("Enter 12-word mnemonic: ").strip()

    generate_2048_onepage(seed)

"""Render the repository-native Yijian mark to Chrome's required PNG sizes."""
from pathlib import Path
from PIL import Image, ImageDraw

directory = Path(__file__).resolve().parent.parent / "extension" / "icons"
directory.mkdir(parents=True, exist_ok=True)
scale = 4
image = Image.new("RGBA", (128 * scale, 128 * scale))
draw = ImageDraw.Draw(image)
def box(coords): return tuple(int(value * scale) for value in coords)
def line(points, width=6, fill="white"):
    draw.line([(int(x * scale), int(y * scale)) for x, y in points], fill=fill, width=int(width * scale), joint="curve")
draw.rounded_rectangle(box((1, 1, 127, 127)), radius=29 * scale, fill="#5274e7")
draw.rounded_rectangle(box((24, 34, 91, 108)), radius=12 * scale, fill="#6e8bed")
line([(43, 23), (105, 23), (105, 84)], 6)
line([(24, 50), (78, 50)], 6)
line([(51, 39), (51, 62)], 6)
line([(35, 66), (69, 91)], 6)
line([(68, 65), (35, 92)], 6)
line([(87, 89), (92, 104)], 5)
line([(83, 100), (96, 100)], 4)
for size in (16, 32, 48, 128):
    image.resize((size, size), Image.Resampling.LANCZOS).save(directory / f"{size}.png")
print("Rendered 16, 32, 48 and 128 px extension icons.")

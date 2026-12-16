import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(BASE, "raw.webm")
CAP_DIR = os.path.join(BASE, "captions")
OUT = os.path.join(BASE, "walkthrough.mp4")
os.makedirs(CAP_DIR, exist_ok=True)

with open(os.path.join(BASE, "marks.json"), encoding="utf-8") as f:
    data = json.load(f)
marks = data["marks"]

# raw duration
dur_txt = subprocess.check_output([
    "ffprobe", "-v", "error", "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1", RAW
]).decode().strip()
duration = float(dur_txt)

W, H, BAND = 1920, 1080, 120
BG = (11, 26, 46)
FG = (255, 255, 255)
FONT_PATH = r"C:\Windows\Fonts\segoeuib.ttf"

starts = [m["t"] for m in marks]
starts[0] = 0.0

def font_for(text: str, max_w: int = 1720, start: int = 46):
    size = start
    while size > 24:
        f = ImageFont.truetype(FONT_PATH, size)
        box = ImageDraw.Draw(Image.new("RGB", (10, 10))).textbbox((0, 0), text, font=f)
        if box[2] - box[0] <= max_w:
            return f
        size -= 2
    return ImageFont.truetype(FONT_PATH, size)

cap_files = []
for i, m in enumerate(marks):
    img = Image.new("RGB", (W, BAND), BG)
    d = ImageDraw.Draw(img)
    # subtle separator line at the top of the caption band
    d.rectangle([0, 0, W, 2], fill=(38, 63, 99))
    f = font_for(m["text"])
    box = d.textbbox((0, 0), m["text"], font=f)
    tw, th = box[2] - box[0], box[3] - box[1]
    x = (W - tw) / 2 - box[0]
    y = (BAND - th) / 2 - box[1]
    d.text((x, y), m["text"], font=f, fill=FG)
    path = os.path.join(CAP_DIR, f"cap_{i:02d}.png")
    img.save(path)
    cap_files.append(path)
    print(f"{i:02d} {starts[i]:6.1f}s  {m['text']}")

# Build ffmpeg command: pad raw to 1080 and overlay each caption band during its interval.
cmd = ["ffmpeg", "-y", "-v", "error", "-i", RAW]
for p in cap_files:
    cmd += ["-loop", "1", "-framerate", "25", "-i", p]

n = len(cap_files)
filters = [f"[0:v]fps=25,pad={W}:{H}:0:0:color=0x0B1A2E[base]"]
prev = "base"
for i in range(n):
    s = starts[i]
    e = starts[i + 1] if i + 1 < n else duration + 5
    out = f"v{i + 1}"
    filters.append(f"[{prev}][{i + 1}:v]overlay=0:960:enable='between(t,{s:.2f},{e:.2f})'[{out}]")
    prev = out
last = prev
script = ";".join(filters)
cmd += ["-filter_complex", script, "-map", f"[{last}]", "-an",
        "-c:v", "libx264", "-preset", "medium", "-crf", "21",
        "-profile:v", "high", "-level", "4.0", "-pix_fmt", "yuv420p",
        "-r", "25", "-movflags", "+faststart", "-t", f"{duration:.3f}", OUT]
print("running ffmpeg...", flush=True)
subprocess.run(cmd, check=True)
print("output:", OUT, os.path.getsize(OUT))

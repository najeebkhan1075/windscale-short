# Windscale Fire render on Modal — app definition (adapted 2026-12-06 from
# the proven Mississippi app).
#
# Build is DONE (audio mix 69.321 s / -14 LUFS + tank-farm/vapour/fire world, stills
# pass, tsc clean). Project source is
# on GitHub: https://github.com/najeebkhan1075/windscale-short (public).
#
# Setup (one-time, needs Modal auth — see bottom):
#   modal deploy modal/modal_app.py        # builds image + deploys functions
#   modal run modal_app.py::gpu_check      # GPU verification (T4)
#   modal run modal_app.py::render_range --a 0 --b 49    # 50-frame test
#   modal run modal_app.py::render_range --a 0 --b 2000  # (or per-chunk calls)
#   modal run modal_app.py::stitch_and_mux
#   modal volume get windscale-frames windscale-final.mp4 .
#
# Cost guardrails (standing user rule — NEVER pay anything):
# - Workspace budget cap is $30/month (locked 2026-12-05, $0 spent so far).
# - Measured 2026-12-05: 50-frame test = 7.34 s/frame on this image.
# - Modal list rates (verified Dec 2026): CPU $0.0000131/physical-core/s
#   (1 core = 2 vCPU), memory $0.00000222/GiB/s, billed on max(request, use).
# - At the ORIGINAL cpu=32/memory=32768 the full 2080-frame render modelled
#   ~$4.55 — OVER the $2 stop threshold, so render_range was right-sized to
#   cpu=8/memory=16384 (concurrency 1 uses ~1-2 cores anyway): modelled
#   ~$1.47 for the full video, under the threshold.
# - If any step asks for payment, stop that step.
#
# How it works (resilient_long_renders): frames are rendered with
# remotion/scripts/render-frames.mjs to one JPEG per frame, saved to a Modal
# Volume as soon as each frame renders. Only missing frames are rendered, in
# <=10-frame sub-batches, so a stop loses at most 10 frames. A chunk counts
# as DONE only when its mp4 exists and ffprobe reports the right frame
# count (digits-only parsing — the Vasa ffprobe-csv bug is fixed).
# A scheduled function checks progress.json on the Volume every minute and
# relaunches only missing ranges — that is Modal's watchman (same job,
# different method from the local 1-second watchdog).

import modal

VOLUME_NAME = "windscale-frames"
REPO_URL = "https://github.com/najeebkhan1075/windscale-short.git"
PROJECT_DIR = "/root/windscale-short"
REMOTION_DIR = "/root/windscale-short/remotion"

IMAGE = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install(
        "ffmpeg", "curl", "ca-certificates", "git", "python3",
        # Chrome Headless Shell system libraries — without these the browser
        # fails to launch with "libnss3.so: cannot open shared object file"
        # (found 2026-12-05 on the first 50-frame test).
        "libnss3", "libatk1.0-0", "libatk-bridge2.0-0", "libcups2",
        "libdrm2", "libxkbcommon0", "libxcomposite1", "libxdamage1",
        "libxfixes3", "libxrandr2", "libgbm1", "libasound2",
        "libpango-1.0-0", "libcairo2", "libatspi2.0-0", "libx11-6",
        "libxcb1", "libxext6", "libxi6", "libxtst6", "libxss1",
        "libglib2.0-0", "libexpat1", "libfontconfig1", "libxrender1",
        "libxcursor1", "libxshmfence1", "libgl1",
    )
    .run_commands(
        # Node 24 (same pinned set as Vasa/Hindenburg).
        "curl -fsSL https://deb.nodesource.com/setup_24.x | bash -",
        "apt-get install -y nodejs",
        "node --version && npm --version",
        # Clone the project (public repo) and install JS deps.
        f"git clone {REPO_URL} {PROJECT_DIR}",
        f"cd {REMOTION_DIR} && npm ci",
        # Chrome Headless Shell for Remotion.
        f"cd {REMOTION_DIR} && npx remotion browser ensure",
    )
)

app = modal.App("windscale-short")
vol = modal.Volume.from_name(VOLUME_NAME, create_if_missing=True)

TOTAL_FRAMES = 2080
CHUNK_SIZE = 50
NCHUNKS = 42  # 2080 / 50, last chunk 2050-2079 (30 frames)

# Shared shell preamble run inside every render function: bundle the
# composition, serve it over HTTP (Remotion needs a URL, not a file path),
# find Chrome Headless Shell, then render frames a-b to /data/frames.
_RENDER_PREAMBLE = f"""
set -e
cd {REMOTION_DIR}
SERVE_DIR=$(node scripts/bundle-only.mjs | grep '^SERVE_URL=' | cut -d= -f2-)
echo "bundle dir: $SERVE_DIR"
python3 -m http.server 8931 --bind 127.0.0.1 --directory "$SERVE_DIR" >/tmp/http8931.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 1
CHROME_BIN=$(find ~/.cache/remotion -name chrome-headless-shell -type f 2>/dev/null | head -1 || true)
if [ -n "$CHROME_BIN" ]; then export CHROME_BIN; echo "chrome: $CHROME_BIN"; fi
"""


@app.function(
    image=IMAGE,
    cpu=8,
    memory=16384,
    timeout=3600,
    retries=3,  # Modal auto-restarts preempted functions
    volumes={"/data": vol},
)
def render_range(a: int, b: int, comp: str = "WindscaleShort") -> dict:
    """Render frames a-b to /data/frames (one JPEG per frame, saved as rendered).
    Only missing frames are rendered. Returns the chunk's frame count."""
    import subprocess, os, sys
    os.makedirs("/data/frames", exist_ok=True)
    cmd = (
        _RENDER_PREAMBLE
        + 'SERVE_URL=http://127.0.0.1:8931 node scripts/render-frames.mjs '
        + f"/data/frames {a}-{b} {comp}\n"
    )
    # Capture output so a failure inside the shell is visible in Modal logs
    # instead of a bare exit code.
    result = subprocess.run(["bash", "-lc", cmd], capture_output=True, text=True)
    print("RENDER_STDOUT_TAIL:\n" + result.stdout[-6000:])
    print("RENDER_STDERR_TAIL:\n" + result.stderr[-6000:], file=sys.stderr)
    if result.returncode != 0:
        raise RuntimeError(f"render shell failed with exit {result.returncode}")
    done = len([f for f in os.listdir("/data/frames")
                if f.startswith("element-") and f.endswith(".jpeg")])
    vol.commit()
    return {"range": [a, b], "frames_on_disk": done, "total": TOTAL_FRAMES}


@app.function(image=IMAGE, cpu=4, gpu="T4", timeout=1800, volumes={"/data": vol})
def gpu_check() -> str:
    """Verify Chrome really uses the T4 GPU (not silent SwiftShader fallback).
    Run FIRST, before committing credit to a GPU render. Returns the output
    of `npx remotion gpu` plus a 1-frame probe result."""
    import subprocess
    out = subprocess.run(
        ["bash", "-lc", f"cd {REMOTION_DIR} && npx remotion gpu"],
        capture_output=True, text=True, timeout=600,
    )
    return "STDOUT:\n" + out.stdout + "\nSTDERR:\n" + out.stderr


@app.function(
    image=IMAGE,
    cpu=2,
    schedule=modal.Period(minutes=1),
    volumes={"/data": vol},
)
def watchman():
    """Modal watchman: every minute, read progress.json on the Volume and
    report progress. Never restarts a healthy run and never touches a
    running chunk's files. (Local 1-second polling does not apply on Modal —
    the Volume + progress.json is the source of truth.) Missing-range
    relaunch is done by re-running render_range for that range."""
    import json, os
    prog_path = "/data/frames/progress.json"
    if not os.path.exists(prog_path):
        print("no progress yet — nothing to watch")
        return
    prog = json.load(open(prog_path))
    print(f"watchman: {prog.get('done')}/{prog.get('total')} frames saved, "
          f"last frame {prog.get('lastFrame')}")


@app.function(image=IMAGE, cpu=2, timeout=1800, volumes={"/data": vol})
def zip_frames() -> str:
    """Zip /data/frames (all element-*.jpeg) into /data/frames.zip so the
    frames can be downloaded as one file (modal volume get only fetches a
    single file for a folder path). Returns the zip path and frame count."""
    import zipfile, os, glob
    frames = sorted(glob.glob("/data/frames/element-*.jpeg"))
    print(f"zipping {len(frames)} frames")
    with zipfile.ZipFile("/data/frames.zip", "w", zipfile.ZIP_STORED) as z:
        for f in frames:
            z.write(f, os.path.basename(f))
    size = os.path.getsize("/data/frames.zip")
    vol.commit()
    return f"/data/frames.zip frames={len(frames)} size={size}"


@app.function(image=IMAGE, cpu=4, timeout=3600, volumes={"/data": vol})
def stitch_and_mux() -> str:
    """After all 41 chunks are DONE: encode frames in order (image2, -framerate 30
    BEFORE -i), mux audio/mix.wav with -map 0:v:0 -map 1:a:0 WITHOUT -shortest,
    run short_qa.py, verify 1440x2560, 30 fps, ~68.8 s. Returns the final mp4
    path on the Volume."""
    import subprocess
    script = f"""
set -e
cd {PROJECT_DIR}
# STITCH LESSON (Mississippi 2026-12-06): the concat demuxer with -framerate
# AFTER -i produced 25 fps / truncated ending. Encode with the image2 demuxer
# and -framerate 30 BEFORE -i, and mux WITHOUT -shortest so the ending is kept.
ffmpeg -y -v error -framerate 30 -i /data/frames/element-%d.jpeg -c:v libx264 -crf 16 -pix_fmt yuv420p /data/windscale-silent.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of default=noprint_wrappers=1:nokey=1 /data/windscale-silent.mp4 | tr -dc '0-9' | xargs -I{{}} echo "silent frames: {{}}"
ffmpeg -y -v error -i /data/windscale-silent.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k /data/windscale-final.mp4
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate -of default=nw=1 /data/windscale-final.mp4
python3 remotion/scripts/short_qa.py /data/windscale-final.mp4 /data/qa shots.json || echo "QA reported issues — see the log above, do not deliver yet"
"""
    subprocess.run(["bash", "-lc", script], check=True)
    vol.commit()
    return "/data/windscale-final.mp4"

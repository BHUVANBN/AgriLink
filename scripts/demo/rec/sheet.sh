#!/usr/bin/env bash
# rec/sheet.sh <clip.mp4> [every-N-seconds]  → out/sheets/<clip>.jpg (4 columns)
set -e
D=$(cd "$(dirname "$0")/.." && pwd)
FF=$D/node_modules/ffmpeg-static/ffmpeg
N=${2:-3}
name=$(basename "$1" .mp4)
dur=$($D/node_modules/ffprobe-static/bin/linux/x64/ffprobe -v error -show_entries format=duration -of csv=p=0 "$1")
rows=$(python3 -c "import math;print(max(1,math.ceil(math.ceil($dur/$N)/4)))")
$FF -y -loglevel error -i "$1" -vf "fps=1/$N,scale=640:-1,tile=4x$rows" -frames:v 1 "$D/out/sheets/$name.jpg"
echo "$D/out/sheets/$name.jpg"

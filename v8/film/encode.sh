#!/usr/bin/env bash
# encode.sh <dir holding A-land, A-port, ... frame folders>: grade, encode for scrubbing (short GOP, no B-frames), export stills
set -e; IN=$1; OUT="$(dirname "$0")/../site/film"; mkdir -p "$OUT"
G0="format=gbrp,split[a][b];[b]gblur=sigma=26[g];[a][g]blend=all_mode=screen:all_opacity=.10,unsharp=5:5:.35"
for s in A B C D E; do for o in land port; do
  case $s in C) G="$G0,curves=all='0/0 .45/.52 .78/.88 1/1'";; E) G="$G0,curves=all='0/0 .4/.47 .7/.79 1/1'";; *) G="$G0,vignette=PI/9";; esac
  d="$IN/$s-$o"; n=$(ls "$d"/*.jpg | wc -l); crf=28; [ $o = port ] && crf=29
  ffmpeg -y -loglevel error -framerate 24 -i "$d/%04d.jpg" -an -filter_complex "$G,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -profile:v high -preset slower -crf $crf -g 6 -keyint_min 6 -sc_threshold 0 -bf 0 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$OUT/$s-$o.mp4"
  ffmpeg -y -loglevel error -i "$d/0000.jpg" -filter_complex "$G" -c:v libwebp -quality 80 "$OUT/$s-$o.webp"
  [ $s = A ] || ffmpeg -y -loglevel error -i "$(printf "$d/%04d.jpg" $((n - 1)))" -filter_complex "$G" -c:v libwebp -quality 80 "$OUT/$s-$o-end.webp"
done; done
cp "$IN/C-land/anchors.json" "$OUT/"; du -ch "$OUT"/*-land.mp4 | tail -1; du -ch "$OUT"/*-port.mp4 | tail -1

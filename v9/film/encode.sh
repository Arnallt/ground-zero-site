#!/usr/bin/env bash
# encode.sh <dir holding A-land, A-port, ... frame folders>: grade, encode for scrubbing (short GOP, no B-frames), export stills
set -e; IN=$1; OUT="$(dirname "$0")/../site/film"; mkdir -p "$OUT"
G0="format=gbrp,split[a][b];[b]gblur=sigma=26[g];[a][g]blend=all_mode=screen:all_opacity=.10,unsharp=5:5:.35"
for s in ${2:-F G}; do for o in land port; do
  case $s in F) G="$G0,curves=all='0/0 .4/.46 .75/.84 1/1',vignette=PI/10";; G) G="$G0,curves=all='0/0 .4/.47 .7/.79 1/1'";; *) G="$G0,vignette=PI/9";; esac
  d="$IN/$s-$o"; n=$(ls "$d"/*.jpg | wc -l); crf=28; [ $s = F ] && crf=31; [ $o = port ] && crf=$((crf + 1))
  ffmpeg -y -loglevel error -framerate 24 -i "$d/%04d.jpg" -an -filter_complex "$G,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -profile:v high -preset slower -crf $crf -g 6 -keyint_min 6 -sc_threshold 0 -bf 0 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$OUT/$s-$o.mp4"
  ffmpeg -y -loglevel error -i "$d/0000.jpg" -filter_complex "$G" -c:v libwebp -quality 80 "$OUT/$s-$o.webp"
  ffmpeg -y -loglevel error -i "$(printf "$d/%04d.jpg" $((n - 1)))" -filter_complex "$G" -c:v libwebp -quality 80 "$OUT/$s-$o-end.webp"
done; done
du -ch "$OUT"/*-land.mp4 | tail -1; du -ch "$OUT"/*-port.mp4 | tail -1

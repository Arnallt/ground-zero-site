# usage: grid.sh prefix f1..f8 -> lab/grid.png (2 columns)
p=$1; shift; i=(); for f in "$@"; do i+=(-i "lab/$p-$f.png"); done
ffmpeg -loglevel error -y "${i[@]}" -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[6][7]hstack[d];[a][b][c][d]vstack=4,scale=1440:-1" lab/grid.png

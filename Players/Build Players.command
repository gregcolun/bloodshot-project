#!/bin/zsh
# Run only when restoring the football scenes in an extracted project.
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
dest="$PWD/../Films/strike/players.glb"
if [[ -s "$dest" ]]; then
  echo 'The player asset is already installed.'
  exit 0
fi
builder="$PWD/build.cjs"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/bloodshot-players.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
for tool in node ffprobe ffmpeg; do
  command -v "$tool" >/dev/null || { echo "$tool is required"; exit 1; }
done
if [[ -n "${MODEL_ARCHIVE:-}" ]]; then
  cp "$MODEL_ARCHIVE" makehuman-data-0.0.2.tgz
else
  npm pack --silent --ignore-scripts makehuman-data@0.0.2
fi
echo '86f5d0072e2701031f8bb71606d9b948fc82ccca36a304661b0a46395b9d9e5e  makehuman-data-0.0.2.tgz' | shasum -a 256 -c -
tar -xzf makehuman-data-0.0.2.tgz package/public/data package/src/json/targets/target-list.json
cp "$builder" build.cjs
node build.cjs players.glb
mv -n players.glb "$dest"
echo "Installed $dest"

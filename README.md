# Bloodshot • Four editable 3D scenes

**[Download the full project (ZIP, 144 MiB)](https://github.com/gregcolun/bloodshot-project/releases/download/v1.0.0/Bloodshot-Project.zip)** · Includes all four 1080p movies with stereo sound, the editable scenes and the prompts.

To create your own 3D animation from an empty folder, use [First-Animation.txt](First-Animation.txt). A [standalone example with stereo effects](Reference/README.md) is available for comparison. For the four projects below, open [Start Here.txt](Start%20Here.txt) or follow the Terminal steps. Rendering the supplied code runs locally and requires no AI account.

If you cloned this repository or used GitHub’s **Code → Download ZIP**, you can render silent movies. For previews and sound, copy the four MP4s from the full project into the same folder as this README.

| Scene | File | Source | Control |
| --- | --- | --- | --- |
| Breakaway | Breakaway-Sound.mp4 | [strike](Films/strike/) | Turf spray |
| Bend | Bend-Sound.mp4 | [freekick](Films/freekick/) and [strike](Films/strike/replay.blood) | Ball trail |
| Equinox | Equinox-Sound.mp4 | [orrery](Films/orrery/) | Red hand |
| Passage | Passage-Sound.mp4 | [icebreak](Films/icebreak/) | Engine glow |

## Restore the portable project on another Mac

Use a fresh copy of Director-Sources. This setup targets an Apple silicon Mac running macOS 15 or later. Install current Xcode Command Line Tools with C23 `#embed` support, Git, Node.js with npm and FFmpeg with ffprobe. See the [Bloodshot prerequisites](https://github.com/anomalyco/bloodshot/blob/b929bef641156b6973037043379338965d271cb4/docs/setup.md).

One-time setup downloads MakeHuman data from npm, the pinned Bloodshot source from GitHub and the Blood toolchain. The player builder checks the package checksum and creates the local character file. Allow time for the first build. Open Terminal in this folder and run the following steps in order. If one fails, resolve it before continuing.

```sh
./Players/Build\ Players.command
git clone https://github.com/anomalyco/bloodshot.git bloodshot
git -C bloodshot checkout --detach b929bef641156b6973037043379338965d271cb4
mkdir -p bloodshot/src/examples/studies work/compiler-cache work/clang-cache
cp -R Films/. bloodshot/src/examples/studies/
export BLOOD_CACHE_DIR="$PWD/work/compiler-cache"
export CLANG_MODULE_CACHE_PATH="$PWD/work/clang-cache"
cd bloodshot
./scripts/bloodshot setup --no-oidn
for film in strike freekick icebreak orrery
do
  ./scripts/bloodshot verify "$film" || break
done
cd ..
node desk/check.mjs
```

## Render a frame or movie

1. Double-click **Render Desk.command**. Leave its Terminal window open. The page runs at http://127.0.0.1:48731 on your Mac. If you already have the desk running from another folder, close that server first.
2. Pick a scene. The large player shows the supplied movie. The buttons below it jump to key frames. Playback starts muted.
3. Choose **Frame** and **Draft** for a quick PNG. To try a change, select **Bend**, then **Bend** below the preview, set **Ball trail** to 0% and render frame 121. Choose **View** beside the newest file under **Exports** to see the result.
4. Restore **Ball trail** to 100% to see the original trail. **Video** renders the full sequence from the beginning. **Final** produces a 1920 × 1080 MP4 at 30 fps. **Include sound effects** copies the matching movie’s audio. If you change the timing, check the sound against the new picture.
5. Find your files in **Exports**. Each render gets a new filename. Use **Stop render** to cancel a job. Press Control-C in Terminal to stop the desk when finished.

## Edit a scene

After setup, edit files under `bloodshot/src/examples/studies/`. The original `Films/` folder is a backup. See the [prompt and file guide](Prompts/README.md) to find the right file.

Both football scenes use code in `strike/`. After editing a shared file, run these commands from Director-Sources to rebuild both. If you only edited `strike/replay.blood` for Bend, the two freekick commands are enough.

```sh
export BLOOD_CACHE_DIR="$PWD/work/compiler-cache"
export CLANG_MODULE_CACHE_PATH="$PWD/work/clang-cache"
cd bloodshot
./scripts/bloodshot build strike
./scripts/bloodshot verify strike
./scripts/bloodshot build freekick
./scripts/bloodshot verify freekick
cd ..
```

**Troubleshooting**  
If Render Desk does not open after setup, run `node desk/server.mjs --open` from Director-Sources. If an edit looks unchanged, open the newest export and check which copy you edited. If sound is unavailable, check the movie filenames above or turn off **Include sound effects**.

## Reference files

- [Movement data and checks](Motion.md) • Carnegie Mellon Graphics Lab
- [Character assets and rebuilding](Face-assets.md) • MakeHuman
- [Example prompts, replies and scene code](Prompts/README.md) • DeepSeek V4.1 Flash via OpenCode

# Halo

Four seconds at 30 fps. The camera pulls back from a gold dial to reveal a blue planet and a small moon. A 48 kHz stereo track follows the pullback with mechanical ticks, a low swell and the moon’s left-to-right pass. Both the picture and the effects are generated locally from the source file.

Use [First-Animation.txt](../First-Animation.txt) to start your own scene. The standalone file [halo.blood](halo.blood) is an optional working example. The timing, orbit and camera helpers also appear in the [saved orbit example](../Prompts/orrery-reply.txt). The scene generates its own geometry.

## Build the example separately

Complete steps 1 and 2 in First-Animation.txt in a new empty folder. In Finder, open the new `studio/src/examples` folder and create a folder named `studies` if necessary. Copy `halo.blood` into `studies`. If a file with that name exists, keep it and make a separate workspace for this example.

In Terminal, type `cd ` with a space, drag that new `studio` folder into the window and press Return. Run one line at a time.

```sh
./scripts/bloodshot verify halo
BLOODSHOT_SPP=8 ./target/halo --size 960x540 --scale 1 --stills target/check --at f0,f60,f119
./target/halo --audio-out target/Halo.wav
BLOODSHOT_SPP=22 ./target/halo --render target/picture.mp4 --backend ffmpeg --size 1920x1080 --scale 1 --no-audio --crf 15 --shutter-deg 115
ffmpeg -n -i target/picture.mp4 -i target/Halo.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -ar 48000 -ac 2 -movflags +faststart target/Halo.mp4
```

Check for 120 clean frames. Look in `target/check` for three stills and `target/Halo.mp4` for the full export with sound. You can change the effects and rerun only the WAV and FFmpeg commands, using a new output name to preserve the previous mix. The project uses the local renderer without an AI account once installed.

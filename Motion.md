# Running and dribbling

The striker’s running cycle uses [Carnegie Mellon Graphics Lab motion data](https://mocap.cs.cmu.edu/), subject 09, trial 01. The [BVH conversion](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/009/09_01.bvh) is by Bruce Hahne. The performer provides movement only. The face and uniform belong to the fictional number 10.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The motion starts with a single right-foot contact and continues up to the next contact with the same foot. The converter reconstructs joint positions from the BVH rotations at 120 samples per second. It extracts ankle position and pitch, pelvis height, shoulder rotation, upper arm direction and forearm direction. It blends the ends of the stride and takes 20 samples per step. The Blood renderer interpolates those samples at each shutter time.

The running cycle fits the alternating touches in the dribble. Each step has a world-space plant, a heel lift and a recovery. The planted foot stays fixed for the middle of the support phase. The hips dip during the feint. The defender has a separate, hand-animated shuffle and lunge. The final kick and keeper dive use keyframed joint targets.

### Files

- [Capture channels](Films/strike/capture.blood) are included in the film. No motion download is necessary to render.
- [Dribble and foot contacts](Films/strike/crossover.blood) set the route. [Player motion](Films/strike/athlete.blood) solves the knees and arms.
- [Dribble prompt](Prompts/crossover.txt) and [example response](Prompts/crossover-reply.txt) cover foot placement and ball movement.
- [Stride check](Checks/stride-check.cjs) samples the approach and checks planted foot drift. It screens for close approaches with four spheres per boot, then checks sample points on the boot upper and sole against the ball. At a touch the boot overlaps the rigid ball by up to 8 mm to approximate compression.
- [Dive check](Checks/check-dive.mjs) tests the overlap at both sleeve ends.

### Optional rebuild

To reproduce the runtime table from the original BVH, run these from the extracted project. The checks below compare the input file against the version used for these films, and compare your generated table to the shipped one.

```sh
cd Motion
curl -fL https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/009/09_01.bvh -o 09_01.bvh
echo '90641ccca814b9d8d59f63576a548bb5612477364462d142a9f741268fbe3b78  09_01.bvh' | shasum -a 256 -c -
node retarget.cjs capture.blood
cmp capture.blood ../Films/strike/capture.blood
```

Keep the CMU credit with the project. See [the database terms](https://mocap.cs.cmu.edu/) before reusing the underlying data separately.

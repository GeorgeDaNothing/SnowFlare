# SnowFlare big air course

![Blender overview](../models/course.jpg)

## Scope and evidence

The baseline is the JSON at c3f02c9. Angles below are calculated from adjacent
coordinates with atan2(dz, dx). X increases downhill, Y across the hill, Z up.
All distances are metres. No venue or survey was supplied. The [FIS document
library](https://www.fis-ski.com/inside-fis/document-library/snowboard) returned
HTTP 403. No external course dimensions were verified. The new values are
simulation assumptions, unsuitable for building a jump or assessing rider safety.

The 25° and 30° targets match the editor's starting angles in
src/views/MoveDesigner.tsx. That example is a slopestyle preset. Its 8 m
table and 4 m drop do not describe this big air course. The other dimensions
are design choices to test a full approach, flight, landing and exit.

| Feature | Original | Revised |
|---|---:|---:|
| Horizontal extent | 81.30 | 149.72 |
| Start to finish drop | 35.40 | 41.74 |
| Constant width | 5 | 10 |
| Tower position (X, Z) | −48, 30 | −48, 30 |
| Initial board centre clearance, vertical | 0.08 | 0.08 |
| Start pitch down | 39.97° | 40° |
| Straight approach, horizontal / drop | 24 / 19.5 | 22.27 / 18.69 |
| Approach grade down | 39.09° average | 40° |
| Lower transition | uneven chords | 24 radius, 40° to flat |
| Level approach | 6 | 4 |
| Takeoff horizontal / rise | 3.50 / 1 | 9.03 / 2.56 |
| Takeoff shape | 20.14° then 12.68° | 16 radius through 25° then 2.50 straight along slope |
| Lip X, Z | 2, 7 | 2.723, 8.256 |
| Vertical lip face | 3.60 | 2.56 |
| Lip to knuckle horizontal / drop | 11.40 / 1.80 | 22 / 2.56 |
| Table grade | +8.97° | flat |
| Knuckle X, Z | 13.4, 5.2 | 24.723, 5.7 |
| Landing entry | abrupt 50.71° down | 12 radius, flat to 30° over 6 horizontal |
| Main landing | 29.15° then 23.50° down | 30° down over 20 horizontal, 11.55 drop |
| Exit | 13° then 8.75° down | 32 radius over 16 horizontal to flat |
| Runout | 2.60 horizontal, still descending | 35 level |
| End X, Z | 33.3, −5.4 | 101.723, −11.742 |

The sampled arcs use at most 2° per chord. The JSON contains all 72
stations. The duplicated lip point was removed. The vertical face is visual
only. The rendered and simulated riding surfaces share the same samples.
The Blender frame, fascia and markings are decorative. The Simulation and Training Log replays load models/SnowFlare.glb through
Three.js. The loader restores Z up and compares the ride surface against
the recorded vertices within 0.1 mm. Older or incompatible profiles and
failed downloads fall back to the recorded terrain. MuJoCo uses the JSON
so decorative meshes cannot change collisions.

## Physics review

Keep the locked MuJoCo WASM 3.9.0 for this revision. npm listed 4.2.0,
a separate major migration requiring API and trajectory regression testing.
The observed failures came from model setup and event logic. Previously,
long collision boxes bridged curved segments, motors drove the approach,
and crossing a fixed X or world elevation triggered landing. The revised
model starts along the slope, uses gravity with pitch damping and a short
motor impulse, places boxes below adjacent chords along their normals and
uses six spherical board contacts. Only board and terrain contacts are
enabled. The solver uses implicitfast, elliptic friction and 0.5 ms steps.
The combined rigid body's centre of mass (0.62 m) and inertia are estimates.
First contact after separation beyond half a board length past the lip
ends the headless run. No touchdown gives null time and X. Replay continues
for 8 s. D marks mid-landing, so touchdown can precede D.

Reference run with 72 kg rider, 5 kg board (1.65 × 0.28 × 0.045), 2 m/s
initial speed, 25° pop direction, zero heading and yaw input 1.
The replay at 4.47 s shows horizontal and vertical velocities of 14.74 and
6.68 m/s. First contact at 6.3565 s puts the board centre at X 31.112,
28.39 beyond the lip. The straight landing starts at X 30.723. A 0.25 ms
step gives X 31.235. At 2 ms it was 33.176. The finer step improves
agreement in this case. With 60 and 85 kg riders at 0.5 ms the corresponding
positions were X 31.56 and 29.89. The latter is on the curved entry.

This is an exploratory model. Touchdown does not establish a successful ride
away. The rider has no active joints, the board cannot flex, snow friction
is fixed and there is no aerodynamic drag or wind. Rotation requests do
not guarantee a completed trick. The API still uses one fixed terrain for
all presets. Changing the pop angle does not reshape the lip. The separate
client estimate in src/lib/physics.ts uses projectile equations and a fixed
drop. Reconcile that estimate with the terrain and calibrate against measured
trajectories before using predicted distances or impact loads for decisions.

## Rebuild and check from the repository root

Run with Python 3, Blender 4.3.2 and installed npm dependencies.
The Blender script replaces the generated scene, so save artistic edits separately.

    python tools/course.py
    blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender_course.py
    blender -b models/SnowFlare.blend --python-exit-code 1 -P tools/export_course.py
    node --import tsx --test src/lib/blenderCourse.test.ts
    node --import tsx server/mujoco/test-integration.ts

For decoration edits alone, save the edited .blend and run only the export
and test commands. Preserve the Ride surface object name and coordinates.
For changes to the course profile, edit tools/course.py and rebuild all files.

The Blender script reopens the file and checks all surface vertices within
0.00001 m. Integration checks include the three primary slopes, reference
landing zone, timestep sensitivity, a truncated run and replay phase timing.

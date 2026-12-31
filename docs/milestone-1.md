# Phase 1 · Milestone 1 — Flight measurements

The simulation page at / and Training Log share RunSummary. The server records
events at every MuJoCo step, attaches a version 1 report to the version 2
replay, then labels sampled frames. JSON export downloads that report at full
precision. It contains the applied numeric inputs and course stations without
the rider name. Legacy replays remain viewable with unavailable solver metrics.

## Input inventory at Milestone 1

For updated inputs and terrain support see [Milestone 2](milestone-2.md).

| Input | Effect in the current rigid model |
|---|---|
| Rider weight | Active mass in kilograms |
| Board length | Active, converted from cm and constrained to 1–2 m |
| Width and thickness | API overrides in cm, default 0.28 and 0.045 m. Board mass fixed at 5 kg |
| Trail type | Selects the initial tower speed. All types share the Big Air mesh |
| Takeoff angle | Pop force direction, constrained to 10–60 degrees. Geometry stays fixed |
| Requested rotation | Scales the motor input by degrees divided by 360. Actual rotation is unconstrained |
| Wind, weather, snow, temperature | Log context only |
| Landing angle, table length, vertical drop | Ignored by solver. Geometry comes from the course JSON |
| Stance, height, experience, flex, board shape | Profile information only |
| Direction, inversion, flip, grab and duration | Descriptive only. No articulated rider yet |

## Reference and definitions

The [legacy fixture](../server/mujoco/fixtures/legacy-v1.json) was generated from
36132ed with a 72 kg rider, 1.65 m board, 2 m/s initial speed, 25° pop input,
zero heading and yaw input 1. It includes a one-second interrupted run and
an eight-second replay sampled at one-second intervals. Keep this fixture
unchanged when updating the current model.

For the same inputs the current solver reports release at 4.4675 s and first
board contact on the landing face at 6.3560 s. The previous 6.3565 s timestamp
paired pre-integration contact with post-integration time. The first contact
ends at 6.3660 s. This short interval illustrates why contact cannot establish
a successful landing.

| Display | Definition | Reference |
|---|---|---:|
| Air time | First contact time minus release time | 1.89 s |
| Rise above release | Highest board-center Z during flight minus release Z | 2.35 m |
| Horizontal travel | XY distance between board-center positions at release and first contact | 27.83 m |
| Speed at contact | Magnitude of board-center velocity before the contact impulse | 18.68 m/s |

Horizontal travel begins at board release. The older lip-to-contact distance
uses a fixed course landmark and therefore differs. The report stores separate
board and combined center-of-mass positions at both events.

Release is the last transition to no board contact near the lip, confirmed
once the board center passes the lip by half a board length. A course exit
means the board center went beyond the modeled horizontal bounds. The first
contact point determines the terrain section. Body collisions are disabled
in the current model. A missing body event provides no evidence of rider safety.
Incomplete flights have null metrics. API failures do not save attempts.
Simulation entries are excluded from personal outcome counts.

## Reproduce

Run npm test, npm run lint, npm run build and the two MuJoCo checks in the
[Phase 1 plan](plans/phase-1.md). The API regression test uses an in-memory
SQLite database. The frame-stride test compares the full report at strides
12 and 101. The summary rounds only for display. These are software checks,
with Windows execution and independent physical validation still outstanding.

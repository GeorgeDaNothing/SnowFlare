# SnowFlare development roadmap

The project starts with reproducible simulation and adds recorded observations later. Only Phase 1 has a development estimate. Phases 2–4 are proposed follow-up work.

## Phase 1 — Simulation without video

Build a manual workflow for comparing simulated runs. Keep MuJoCo as the forward solver, Blender and Three.js for rendering, and OpenSim as an optional offline research tool. The [detailed plan](phase-1.md) includes acceptance tests and data requirements.

| Milestone | Deliverable | Developer weeks |
|---|---|---:|
| 1 | Consistent simulation metrics, event timing and replay | 2 |
| 2 | Versioned rider, equipment and course profiles | 2–3 |
| 3 | Articulated athlete, rig and manual pose editor | 3–4 |
| 4 | Board flex, snow contact, wind and drag | 3–4 |
| 5 | Biomechanics checks, synchronized replay, charts and exports | 3–4 |
| 6 | Verification, uncertainty reporting and Windows testing | 3–5 |

Budget 16–22 weeks for one experienced full-time developer with periodic biomechanics review. Independent measurements and external validation have separate timelines.

**Completion check.** Reopen a saved experiment, reproduce both runs, identify changed inputs and show uncertainty for each reported quantity. No camera or recording is required.

## Phase 2 — Video capture and motion reconstruction

- Define consent, local storage, retention and deletion controls before collecting footage.
- Add camera calibration, timestamp handling and video import. Evaluate OpenCV and MediaPipe for pose estimation.
- Map observed joints to the Phase 1 coordinate system. Preserve confidence, occlusion, missing samples and scale uncertainty.

**Completion check.** Replay a permitted reference recording with synchronized pose data. Flag gaps and unreliable depth estimates. Verify deletion removes the recording and derived data.

## Phase 3 — Compare observations with simulations

- Align trials by independently identified events. Preserve original timestamps and distinguish observations from model predictions.
- Compare trajectories and joint angles only where the observations support those quantities.
- Separate calibration trials from held-out evaluation trials. Report errors, sample sizes, uncertainty and conditions for each metric.

**Completion check.** Reproduce a comparison report from saved inputs and flag measurements that lack adequate evidence.

## Phase 4 — Coach-assisted review

- Obtain independent biomechanics and coaching review of the intended use and evidence for each metric.
- Provide annotated side-by-side playback, review notes and permission-controlled exports.
- Limit conclusions to validated conditions. Keep injury predictions, personal jump prescriptions and automated safety clearance outside the workflow.

**Completion check.** A reviewer can trace each displayed measurement to its source, validation record and limitations. Unsupported results stay marked as experimental or unavailable.

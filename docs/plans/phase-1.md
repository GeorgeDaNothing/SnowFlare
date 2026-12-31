# SnowFlare Phase 1 · Big Air simulation without video

**Status** Proposed implementation plan based on commit 36132ed. See the
[course review](../big-air.md) and [Windows setup](../../WINDOWS.md).

## What the user can do at release

Create a rider from manually entered measurements, choose equipment and a
versioned course, define a movement with keyframes, run a simulation, and
compare two runs side by side. Save a hypothesis, the results and a note
in the training log. Export a report that another person can reproduce.

Example first experiment — duplicate the same simulated run, change only the
board flex model and compare board deflection and contact timing. The report
lists every input that changed, the numerical sensitivity and any unknowns.
If the difference is smaller than the numerical variation, label the
comparison inconclusive.

No camera, video upload, pose extraction, MediaPipe, or recording workflow
in Phase 1. Existing unrelated video features can stay isolated. Use manual
inputs, synthetic motion, published reference data with documented permissions
and optional existing non-video measurements. The core workflow runs without
cloud AI, sensors or additional hardware.

A profile based on body measurements does not establish how someone actually
moves. Outputs describe simulated scenarios. Do not prescribe jump settings,
predict injury, rate personal readiness or classify a landing as safe.
First contact, sustained board contact and a controlled ride-away are
different outcomes. Only report events the model can detect.

## Architecture and ownership

| Layer | Decision | Main files or proposed area |
|---|---|---|
| Web app | Retain React, TypeScript and Three.js | src/views/Simulation.tsx, TrainingLog.tsx, Presets.tsx |
| API | Validate and normalize requests, limit job time and concurrency, enforce account ownership | server/routes/simulation.ts |
| Solver | Keep pinned MuJoCo WASM as the default. Run jobs in a Node worker so a simulation cannot block the API | server/mujoco/ |
| Geometry | One versioned course profile drives collisions, replay and Blender export | tools/course.py, tools/blender_course.py, tools/export_course.py |
| Rider | Export a rigged Blender GLB and map joint names and local axes explicitly | models/, src/components/SimulationAnimation.tsx |
| Data | Keep SQLite, add versioned run snapshots and portable JSON and CSV exports | server/db.ts, server/routes/logs.ts, src/types/ |
| Research | Separate optional Python environment for OpenSim and reference checks | proposed research/opensim/ |

Keep one forward simulation in production. Use OpenSim offline for joint
coordinate checks and exploratory inverse dynamics. A second implementation
of the same assumptions cannot validate the assumptions. Evaluate native
MuJoCo only if profiling demonstrates a WASM capability or performance limit.

## Schedule and milestones

Planning estimate for one experienced full-time developer with periodic
biomechanics review. Allow 16–22 developer weeks for the prototype and
verification. External measurements and independent validation have separate
timelines. Re-estimate after milestones 1 and 3.

### 1. Establish a trustworthy baseline · 2 weeks

- Freeze the current reference inputs, model versions, replay and test results.
  Preserve old replays as read-only fixtures. Inventory each UI input as
  active, ignored, derived or display-only. Show inactive fields in the UI.
- Trace src/lib/physics.ts, riskEngine.ts and the simulation route. Today the
  summary can use a projectile estimate while the animation uses MuJoCo.
  Derive displayed metrics and replay from one solver run. Remove unsupported
  impact-G and personal risk judgments from this workflow, including exports.
- Record events at solver frequency before replay downsampling. Track final
  release from the lip, first subsequent board contact, terrain section,
  separation after contact, loss of course and timeout. Distinguish body
  contact from board contact using geometry IDs. Record null for missing events.
- Define airtime from release to first contact, apex relative to release,
  and horizontal travel from the same tracked board point at both events.
  Store center-of-mass and board measurements separately.
- Pass when the dashboard, saved log and exported report agree to display
  precision, a truncated run has no invented landing, an API failure shows
  unavailable metrics, and changing replay frame rate leaves event times intact.

### 2. Version inputs and course geometry · 2–3 weeks

- Add rider height, mass, stance, optional segment lengths and measurement
  uncertainty. Record equipment mass separately. Store board dimensions,
  binding locations and angles, and flex data with units and provenance.
  Estimate missing dimensions explicitly. Permit corrections and reset.
- Keep the current Blender course as a named synthetic fixture. Import
  surveyed profiles only with units, source, coordinate convention, date
  and uncertainty. Reject invalid sections, nonfinite values and mismatched
  units. Preserve intentional vertical visual faces outside collision geometry.
- Separate course slope from rider controls. Tie the Big Air preset to its
  actual geometry. Disable unsupported terrain types in this simulation.
  Identify geometry by content and version. Fall back to the saved mesh
  when an old replay differs from the current GLB.
- Pass when changing presets affects documented solver inputs, stale models
  cannot appear over a different surface, regular and goofy setups mirror
  correctly and profile edits cannot alter historical runs.

### 3. Articulated rider and motion editor · 3–4 weeks

- Start with a floating pelvis, trunk, head and paired upper arms, forearms,
  hands, thighs, shanks and feet. Model joint limits, segment masses, centers
  of mass and inertia. Document the reference population and limitations
  of every scaling method. Avoid extrapolating adult data to younger riders.
- Attach boots to bindings with a documented compliance model. Test closed
  kinematic loops on a stationary board before enabling full-course runs.
  Add body collision groups and separate board, body and terrain contacts.
- Provide a manual pose timeline with editable target joint angles,
  interpolation, limits and a neutral reference motion. Drive internal joints
  with bounded torques. Record actual and requested angles separately.
  Remove artificial free-body propulsion or spin from the research model.
- Rig a Blender athlete with the same rest pose and axes. Animate simulated
  transforms directly. Keep the old stylized rider for legacy replay files.
- Pass when mass sums match inputs, mirrored poses pass, joints stay within
  documented tolerances, feet stay attached, and a torque-free flight test
  conserves angular momentum within the declared numerical tolerance.

### 4. Board, snow and air · 3–4 weeks

- Keep a rigid baseline and implement a segmented board with bending and
  torsional compliance, damping and distributed contact. Fit only to documented
  bench data. Mark unsourced parameters experimental. Check response against
  a simple beam test and compare multiple segment counts.
- Add normal compliance and directional sliding friction. Separate material
  parameters from solver settings. Define snow scenarios as parameter ranges,
  with source and uncertainty. Do not infer friction from weather labels alone.
- Add wind-relative drag with air density, projected area and drag coefficient.
  Start with an explicit constant area, then test pose-dependent estimates.
  Compute force direction in world coordinates and document its application
  point. Keep lift disabled unless defensible data becomes available.
- Pass free-flight, incline, static deflection, damping, zero-relative-wind
  and mirrored crosswind tests. Isolate each effect with a feature switch.
  Record energy added by joint actuators and dissipated by contacts.

### 5. Biomechanics, comparison and reporting · 3–4 weeks

- Export time-aligned segment poses, joint angles, velocities, contact
  locations, external forces and moments with units, reference frames and
  filtering settings. Preserve full-rate signals for force analysis.
- Build an optional OpenSim example with a documented model license,
  coordinate mapping, scale factors and synthetic trial. Check a static pose
  and a known motion before inverse dynamics. Report residual forces and
  moments. Suppress joint-load estimates when external loads, mapping or
  residual checks are inadequate. Keep experimental loads out of coaching UI.
- Add synchronized replays aligned by release or first contact, slow motion,
  frame stepping, angle and velocity plots, center-of-mass trace and changed
  input list. Time-normalized playback must preserve original event times.
- Save run pairs, manual notes and tags. Separate simulation history from
  real training observations. Show provenance beside each plot. Provide
  local export and deletion for personal measurements.
- Pass when a run can be reproduced from its snapshot, a saved pair reopens
  with identical metrics, missing events disable unavailable alignment modes,
  and the app works with the Python environment absent.

### 6. Verification, uncertainty and Windows release · 3–5 weeks

- Compare each new model against its baseline. Vary timestep, contact
  stiffness, board resolution and key unknown inputs. Record all runs,
  including unstable and incomplete cases. Do not silently discard failures.
- Predefine reference cases and numerical tolerances before tuning. For
  the existing rigid reference, retain its 0.5 m touchdown refinement check.
  For the new model use provisional targets of 0.02 s event-time change
  and 0.5 m touchdown change when halving timestep. Test representative
  profiles and boundary cases. Flag event-class changes as unstable even
  when distances are close. These are engineering checks only.
- Compare simulated quantities with independent, appropriately licensed
  non-video datasets where available. Examples include board deflection
  measurements, published instrumented trials and synchronized force records.
  Keep calibration and evaluation trials separate. Report sample size,
  bias, absolute errors, missing data and applicable conditions per metric.
  Without suitable observations, mark the metric externally unvalidated.
- Benchmark CPU time, peak memory, replay size, API responsiveness and
  playback on an identified Windows 10 x64 machine. Test fresh install,
  offline runtime after installation, job cancellation, concurrent requests,
  old log migration and rollback from a database backup.
- Ship the Windows guide, reproducible fixtures, model assumptions register,
  validation matrix and known limitations. Require independent biomechanics
  review and appropriate real-world evidence before any instructional claims.

## Minimum run record

| Group | Required contents |
|---|---|
| Identity | Run ID, creation time, schema, app commit, solver and model versions |
| Inputs | Immutable rider, board, motion, course, environment, units, parameter sources and ranges |
| Computation | Timestep, solver settings, feature switches, seed if sampled, warnings, completion status |
| Output | Full-rate events, summary with units, replay transforms and sampling rate, optional signal files |
| Evidence | Test status, numerical sensitivity, external validation status and missing evidence |
| Review | Parent run, changed fields, notes and export version |

Use SI units internally and explicit angle conversions at the UI boundary.
Keep X forward, Y lateral and Z up. Document quaternion order at each
interface. Keep measurements local by default and omit identifying fields
from shared reports. Validate imported file sizes, schema and finite values.

## First ten working days

| Days | Deliverable |
|---|---|
| 1–2 | Record reference and interrupted runs, inventory ignored controls, capture existing Windows and Linux test status |
| 3–4 | Define versioned request, event and result types, fixtures and compatibility readers |
| 5–6 | Implement one full-rate event recorder shared by headless simulation and replay |
| 7–8 | Wire results, training log and export to the same run. Handle unavailable metrics and remove unsupported safety judgments |
| 9–10 | Test missing contact, duplicate contacts, different frame strides, old replay loading and API errors. Demonstrate reproducible comparison of two stored summaries |

## Existing checks to preserve

Run after installing dependencies with npm ci. The explicit test paths also
work in Windows Command Prompt.

    npm run lint
    npm run build
    node --import tsx --test src/lib/assetReferences.test.ts src/lib/blenderCourse.test.ts src/lib/chaseCamera.test.ts src/lib/replayPalette.test.ts
    node --import tsx server/mujoco/test-smoke.ts
    node --import tsx server/mujoco/test-integration.ts

Add each milestone's regression tests to a cross-platform npm test command
and CI. Keep existing tests alongside new fixtures. Record platform and
dependency versions with results.

## Phase 2 handoff

Reserve a motion-source field for future recorded data. A later capture
pipeline can map timestamped observations, confidence and missing joints to
the same coordinate system. Keep observations distinct from simulated states.
Video collection, consent, calibration, pose inference and comparison to
personal recordings require a separate plan.

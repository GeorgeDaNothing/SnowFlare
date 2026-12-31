# Phase 1 · Milestone 2 — Versioned Big Air profiles

## Try it

1. In **Presets → Personal**, add or edit a profile. Enter mass separately
   from equipment. Optional thigh, shin and torso lengths accept corrections.
   Clear a length and save to return to its estimate.
2. In **Board**, enter dimensions and combined board and binding mass. The
   thickness field describes the effective collision model. Binding spacing
   is center to center. A positive offset moves both centers toward the nose.
   Stiffness in N·m² requires a source. The rating is a separate text field.
3. In **Snow Trails**, choose Big Air. Leave the synthetic course selected
   or import a JSON profile. The preview derives lip and landing angles,
   horizontal table length and total drop from stations. The pop direction
   affects the motor input independently of the lip angle.
4. Run a simulation and expand **Applied inputs**. Export JSON or reopen the
   run in Training Log. Edit a preset and run again to create a new result.
   Previously saved runs retain their own input values and geometry.

## What changes the simulation

| Input | Current behavior |
|---|---|
| Rider mass and board mass | Combined rigid body mass. Inertia is still approximated from rider mass. |
| Board length, width and effective thickness | Set the board shape in replay and the contact probe locations and radii in MuJoCo. |
| Stance and spin direction | Each reverses the signed yaw command. The rotation request does not guarantee a completed rotation. |
| Binding positions and angles | Replay boots follow binding centers. Goofy swaps the leading foot and mirrors angles. No simulated ankle forces yet. |
| Height, segment lengths and uncertainty | Stored for later biomechanics. Missing lengths use 24.5%, 24.6% and 30% of height for thigh, shin and torso. These are illustrative proportions with no individual or age-specific validation. |
| Board flex, shape, weather and snow | Descriptive only. The board remains rigid and friction fixed. |
| Course | Width and stations drive collision and replay geometry. Imported courses use their own surface mesh. The synthetic course uses the Blender asset when it matches. |

The solver supports Big Air only. Earlier presets for other disciplines remain
available as references. Legacy Big Air takeoff angles are treated as pop
directions. Legacy scalar terrain dimensions do not override the profile.

## Survey import contract

Use **Download JSON template** in the trail editor. The sample geometry is
synthetic. Fill in the blank provenance fields and supply the actual stations
before importing. Use local coordinates in metres, X forward and Z upward.
The model extrudes a single centerline with constant width and no cross-slope.

| Field | Required value |
|---|---|
| version, units, axes | 1, m, x-forward-z-up |
| source, date | Source description and valid YYYY-MM-DD date |
| uncertaintyM | Nonnegative measurement uncertainty in metres |
| widthM | Constant course width in metres |
| stations | Ordered list of objects with label, x and z |

Files are limited to 128 KiB in the editor. Use up to 512 stations with
unique lowercase labels containing letters, digits and underscores, beginning
with a letter. Retain these landmarks in order.

    tower_top → inrun_end → deck_start → takeoff_start → straight_start
    → takeoff_lip → cliff_bottom → knuckle → landing_upper → landing_mid
    → landing_lower → landing_end → runout

Extra stations can describe curves. Adjacent X coordinates must advance by
at least 0.01 m except for the descending vertical face from takeoff_lip to
cliff_bottom. That face is visual only. The first segment determines the
initial pitch. Initial board center elevation is 0.08 m above the first point.

Each new API report includes a versioned presets snapshot and a geometry
revision computed from the width, station list and starting pose. Measurement
source and uncertainty stay separate from the geometry revision. The exported
report includes measurements and survey provenance, so review it before sharing.
Uncertainty is recorded without propagation through the solver.

## Verification

Run `npm test`, `npm run lint`, `npm run build` and the MuJoCo integration
test in the [Phase 1 plan](plans/phase-1.md). The API test stores a synthetic
survey, runs a simulation, changes the saved survey and verifies the original
report survives unchanged. These checks establish software consistency.
They do not validate course suitability, biomechanical accuracy or rider safety.

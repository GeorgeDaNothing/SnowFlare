"""Generate the fixed SnowFlare simulation course in metres, X forward and Z up."""
import json
from pathlib import Path
from math import sin, cos, tan, radians

root = Path(__file__).resolve().parents[1]
points = []


def point(label, x, z):
    points.append(dict(label=label, x=round(x, 6), z=round(z, 6)))
    return x, z


def arc(label, end, start, radius, a, b, count):
    x, z = start
    for i in range(1, count + 1):
        t = a + (b - a) * i / count
        last = point(end if i == count else f'{label}_{i}',
                     x + radius * (sin(t) - sin(a)),
                     z + radius * (cos(a) - cos(t)))
    return last


def generate():
    points.clear()
    a, b, c = map(radians, (40, 25, 30))
    point('tower_top', -48, 30)
    height = 5.7 + 24 * (1 - cos(a))
    base = point('inrun_end', -48 + (30 - height) / tan(a), height)
    x, z = arc('transition', 'deck_start', base, 24, -a, 0, 20)
    start = point('takeoff_start', x + 4, z)
    x, z = arc('takeoff', 'straight_start', start, 16, 0, b, 13)
    x, z = point('takeoff_lip', x + 2.5 * cos(b), z + 2.5 * sin(b))
    point('cliff_bottom', x, 5.7)
    knee = point('knuckle', x + 22, 5.7)
    x, z = arc('roll', 'landing_upper', knee, -12, 0, -c, 15)
    point('landing_mid', x + 10, z - 10 * tan(c))
    end = point('landing_lower', x + 20, z - 20 * tan(c))
    x, z = arc('exit', 'landing_end', end, 32, -c, 0, 15)
    point('runout', x + 35, z)
    return dict(start_pose=dict(x=-48, z=30.08, pitch_degrees=40),
                profile=dict(width=10, points=points,
                             aliases=dict(A='tower_top', B='inrun_end', C='takeoff_lip', D='landing_mid'),
                             segments=dict(inrun=['tower_top', 'inrun_end'],
                                           takeoff=['straight_start', 'takeoff_lip'],
                                           landing=['landing_upper', 'landing_lower'])))


if __name__ == '__main__':
    path = root / 'server/mujoco/config/big_air_kicker.json'
    path.write_text(json.dumps(generate(), indent=2) + '\n')

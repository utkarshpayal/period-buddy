"""Converts the logo loader SVGs to Lottie for phones (no dependencies).

    python3 scripts/generate-loader-lottie.py

React Native can't play a CSS-animated SVG, so assets/loaders/*.svg (played
as they are on web) become assets/animations/nura-loader-on-*.json. Shapes and
colours are read from the SVG; the timing below mirrors its @keyframes, so
change both together.
"""
import json
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
FR, SECS = 60, 2.6
END = FR * SECS
EASE = (0.25, 0.1, 0.25, 1)
EASE_IN_OUT = (0.42, 0, 0.58, 1)


def path(d):
    """An absolute M/C/L/Q/Z path as a Lottie bezier."""
    pts, ins, outs, closed = [], [], [], False
    for cmd, args in re.findall(r"([MCLQZ])([^MCLQZ]*)", d):
        n = [float(x) for x in re.findall(r"-?\d*\.?\d+", args)]
        if cmd == "Z":
            closed = True
        elif cmd in "ML":
            for i in range(0, len(n), 2):
                pts.append(n[i : i + 2]); ins.append([0, 0]); outs.append([0, 0])
        else:
            step = 6 if cmd == "C" else 4
            for i in range(0, len(n), step):
                p0, c, p = pts[-1], n[i : i + step - 2], n[i + step - 2 : i + step]
                if cmd == "Q":  # quadratic -> cubic
                    c = [p0[k] + 2 / 3 * (c[k] - p0[k]) for k in (0, 1)] + [p[k] + 2 / 3 * (c[k] - p[k]) for k in (0, 1)]
                outs[-1] = [c[0] - p0[0], c[1] - p0[1]]
                pts.append(p); ins.append([c[2] - p[0], c[3] - p[1]]); outs.append([0, 0])
    if closed and pts[0] == pts[-1]:
        ins[0] = ins[-1]
        pts.pop(); ins.pop(); outs.pop()
    return {"ty": "sh", "ks": {"a": 0, "k": {"v": pts, "i": ins, "o": outs, "c": closed}}}


def still(v):
    return {"a": 0, "k": v}


def anim(keys, delay=0):
    """keys: (percent of the loop, value, easing towards the next key)."""
    out = []
    for pct, value, ease in keys:
        k = {"t": round(pct / 100 * END + delay * FR, 3), "s": value}
        if ease:
            n = len(value)
            k["o"] = {"x": [ease[0]] * n, "y": [ease[1]] * n}
            k["i"] = {"x": [ease[2]] * n, "y": [ease[3]] * n}
        out.append(k)
    return {"a": 1, "k": out}


def rgba(hex_):
    return still([round(int(hex_[i : i + 2], 16) / 255, 4) for i in (1, 3, 5)] + [1])


def fill(hex_):
    return {"ty": "fl", "c": rgba(hex_), "o": still(100), "r": 1}


def group(name, items):
    tr = {"ty": "tr", "p": still([0, 0]), "a": still([0, 0]), "s": still([100, 100]), "r": still(0), "o": still(100)}
    return {"ty": "gr", "nm": name, "it": items + [tr]}


def layer(ind, name, shapes=None, ks=None, **extra):
    base = {"o": still(100), "r": still(0), "p": still([0, 0, 0]), "a": still([0, 0, 0]), "s": still([100, 100, 100])}
    base.update(ks or {})
    out = {"ddd": 0, "ind": ind, "ty": 4 if shapes else 3, "nm": name, "sr": 1, "ks": base, "ip": 0, "op": END, "st": 0, "bm": 0}
    if shapes:
        out["shapes"] = [group(name, shapes)]
    out.update(extra)
    return out


def convert(svg, name):
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', svg)[1].split())
    masks = re.findall(r'<path class="nl[lb]-arm[^>]*stroke-width="(\d+)" d="([^"]+)"', svg)
    arms = re.findall(r'<path fill="(#\w+)" d="([^"]+)"', svg)
    dot = re.search(r'<circle class="nl[lb]-dot" fill="(#\w+)" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"', svg)
    assert len(masks) == len(arms) == 2 and dot

    root = layer(1, "Root", ks={"p": still([-x, -y, 0])})
    body = layer(2, "Body", parent=1, ks={
        "a": still([256, 300, 0]), "p": still([256, 300, 0]),
        "s": anim([(0, [100, 100, 100], EASE_IN_OUT), (36, [100, 100, 100], EASE_IN_OUT),
                   (52, [103.5, 103.5, 100], EASE_IN_OUT), (68, [100, 100, 100], None)]),
    })
    cx, cy, r = map(float, dot.groups()[1:])
    move = [(0, 0, 100, 100), (14, -14, 100, 100), (36, 5, 106, 94), (46, 0, 100, 100), (78, 0, 100, 100), (90, 0, 82, 82), (100, 0, 100, 100)]
    last = len(move) - 1
    dot_layer = layer(3, "Dot", [{"ty": "el", "p": still([0, 0]), "s": still([r * 2, r * 2])}, fill(dot[1])], parent=1, ks={
        "p": anim([(t, [cx, cy + dy, 0], EASE if i < last else None) for i, (t, dy, _, _) in enumerate(move)]),
        "s": anim([(t, [sx, sy, 100], EASE if i < last else None) for i, (t, _, sx, sy) in enumerate(move)]),
    })

    layers = [dot_layer]
    for i in (1, 0):  # the second arm is drawn over the first
        width, line = masks[i]
        delay = 0.18 * i
        trim = {
            "ty": "tm", "m": 1, "o": still(0),
            "e": anim([(0, [0], (0.45, 0, 0.2, 1)), (38, [100], None)], delay),
            "s": anim([(60, [0], (0.6, 0, 0.6, 1)), (92, [100], None)], delay),
        }
        stroke = {"ty": "st", "c": rgba("#ffffff"), "o": still(100), "w": still(float(width)), "lc": 1, "lj": 1, "ml": 4}
        layers.append(layer(4 + i * 2, f"Reveal{i + 1}", [path(line), trim, stroke], parent=2, td=1))
        layers.append(layer(5 + i * 2, f"Arm{i + 1}", [path(arms[i][1]), fill(arms[i][0])], parent=2, tt=1))
    return {"v": "5.7.0", "nm": name, "fr": FR, "ip": 0, "op": END, "w": w, "h": h, "ddd": 0, "assets": [], "layers": layers + [body, root]}


for variant in ("on-light", "on-brand"):
    name = f"nura-loader-{variant}"
    with open(f"{ROOT}/loaders/{name}.svg") as f:
        data = json.dumps(convert(f.read(), name), separators=(",", ":"))
    with open(f"{ROOT}/animations/{name}.json", "w") as f:
        f.write(data)
    print(name, len(data), "bytes")

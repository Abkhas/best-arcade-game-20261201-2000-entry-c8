#!/usr/bin/env python3
"""render_shots.py — render the 4 VOIDSLING IX screenshots with Pillow.

Reads render-manifest.json (written by tools/parse-config.mjs from the game's
own config + posed shot worlds) and draws each shot at 1280x720 JPEG. This is
a MIRROR of game/src/render.js: same layout, same numbers, same text — the
Python drawing only exists because this VM has no browser; the canvas code is
the real game and this file follows it line for line where the two can match.
Deterministic: no randomness anywhere, fixed poses from the manifest, so two
runs of the same shot are byte-identical.

Usage: python3 tools/render_shots.py [--out screenshots] [--quality 82]
"""
import argparse
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

W, H = 1280, 720
BOSS_POS = (640, 110, 42)

STARS = [
    (80, 90, 2), (190, 60, 1.5), (300, 130, 2), (420, 80, 1.5), (520, 140, 2),
    (700, 70, 1.5), (820, 120, 2), (960, 80, 1.5), (1140, 130, 2), (1210, 90, 1.5),
    (150, 190, 1.5), (260, 220, 2), (480, 200, 1.5), (760, 180, 2), (1020, 200, 1.5),
    (60, 300, 2), (1120, 300, 1.5), (1180, 240, 2), (340, 260, 1.5), (620, 240, 1.5),
]


def font(size, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, size)


def hexcol(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def text(d, xy, s, size, color, bold=True, anchor="mm"):
    d.text(xy, s, font=font(size, bold), fill=color, anchor=anchor)


def text_left(d, xy, s, size, color, bold=True):
    d.text(xy, s, font=font(size, bold), fill=color, anchor="lm")


def diamond(d, x, y, r, color):
    d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=color)


def diamond_outline(d, x, y, r, color, width=2):
    d.line([(x, y - r), (x + r, y), (x, y + r), (x - r, y), (x, y - r)],
           fill=color, width=width, joint="curve")


def dashed_circle(d, cx, cy, r, color, width=2):
    # 36 short arc segments with gaps, like a canvas setLineDash([12, 9]).
    for i in range(36):
        a0 = i * 10
        a1 = a0 + 6
        d.arc([cx - r, cy - r, cx + r, cy + r], a0, a1, fill=color, width=width)


def draw_sky(img, d, c):
    # Vertical gradient: skyTop -> skyMid -> #7a1e2b -> horizon -> #2a0a12.
    stops = [
        (0.00, hexcol(c["skyTop"])),
        (0.55, hexcol(c["skyMid"])),
        (0.72, hexcol("#7a1e2b")),
        (0.85, hexcol(c["horizon"])),
        (1.00, hexcol("#2a0a12")),
    ]
    for y in range(H):
        t = y / (H - 1)
        for i in range(len(stops) - 1):
            t0, col0 = stops[i]
            t1, col1 = stops[i + 1]
            if t0 <= t <= t1:
                f = 0 if t1 == t0 else (t - t0) / (t1 - t0)
                d.line([(0, y), (W, y)], fill=lerp(col0, col1, f))
                break
    # The sinking sun: glow + solid disc low on the right horizon.
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r in range(170, 0, -2):
        a = int(115 * (1 - r / 170) ** 2)
        gd.ellipse([1080 - r, 580 - r, 1080 + r, 580 + r],
                   fill=(255, 150, 60, a))
    img.paste(Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB"), (0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([1080 - 64, 580 - 64, 1080 + 64, 580 + 64], fill=hexcol("#ffb347"))
    # Stars in the upper sky only.
    for (x, y, r) in STARS:
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255))
    return d


def draw_planet(d, p, orbit_locked, c):
    x, y, r, ring = p["x"], p["y"], p["r"], p["ring"]
    rim = hexcol(p["rim"])
    # Soft rim glow: the rim colour darkened toward the night sky.
    halo = tuple(int(rim[i] * 0.25 + 26 * 0.75) for i in range(3))
    d.ellipse([x - r - 14, y - r - 14, x + r + 14, y + r + 14], fill=halo)
    # Dashed gravity ring — the slingshot line.
    dashed_circle(d, x, y, ring, rim, width=2)
    # The body: solid black silhouette.
    d.ellipse([x - r, y - r, x + r, y + r], fill=(13, 6, 24))
    # Thick rim light: chunky arc on the sun side (lower right).
    d.arc([x - r + 2, y - r + 2, x + r - 2, y + r - 2], 18, 135,
          fill=rim, width=7)
    text(d, (x, y - r - 18), p["name"], 17, rim)
    if orbit_locked:
        text(d, (x, y + r + 18), "ORBIT LOCK +20", 15, hexcol(c["gold"]))


def draw_boss(d, world, c):
    x, y, r = BOSS_POS
    d.ellipse([x - r, y - r, x + r, y + r], fill=(5, 3, 10))
    d.ellipse([x - r, y - r, x + r, y + r], outline=hexcol(c["horizon"]), width=6)
    # Gold accretion arc, upper half.
    d.arc([x - r - 9, y - r - 9, x + r + 9, y + r + 9], 207, 333,
          fill=hexcol(c["gold"]), width=4)
    text(d, (x, y + r + 20), "THE KING %sS!" % world["bossPhase"], 15,
         hexcol(c["horizonGlow"]))


def draw_world(img, d, world, c, m):
    # Shards: bright white-gold diamonds.
    for s in world["shardsArr"]:
        if s.get("taken"):
            continue
        diamond(d, s["x"], s["y"], 9, hexcol(c["shard"]))
        diamond(d, s["x"], s["y"], 4, (255, 255, 255))
    # Rocks: dark silhouettes with red rims.
    for rk in world["rocks"]:
        if rk["x"] < 0:
            continue
        pts = []
        for i in range(5):
            a = (i / 5) * math.pi * 2 + (rk.get("spin") or 0)
            pts.append((rk["x"] + math.cos(a) * rk["r"],
                        rk["y"] + math.sin(a) * rk["r"]))
        d.polygon(pts, fill=hexcol(c["rock"]))
        d.line(pts + [pts[0]], fill=hexcol(c["rockRim"]), width=3, joint="curve")
    # Tide arrow: giant chevron band across the middle of the field.
    tide = world["tide"]
    if tide["phase"] != "calm":
        direction = 1 if tide["direction"] == "RIGHT" else -1
        surge = tide["phase"] == "surge"
        col = hexcol(c["horizon"]) if surge else hexcol(c["gold"])
        cy = 392
        pts = [
            (640 - direction * 210, cy - 26),
            (640 + direction * 150, cy - 26),
            (640 + direction * 150, cy - 52),
            (640 + direction * 250, cy),
            (640 + direction * 150, cy + 52),
            (640 + direction * 150, cy + 26),
            (640 - direction * 210, cy + 26),
        ]
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.polygon(pts, fill=col + (217 if surge else 128,))
        img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))
        d = ImageDraw.Draw(img)
        text(d, (640, cy), "TIDE SURGE %s" % ("->" if direction > 0 else "<-"),
             26, hexcol("#1a0b2e"))
    # Ember's flame trail: fading orange circles, newest brightest.
    trail = world["ember"]["trail"]
    for i, p in enumerate(trail):
        a = int((i / max(1, len(trail))) * 140)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        rr = 4 + (i / max(1, len(trail))) * 10
        ld.ellipse([p["x"] - rr, p["y"] - rr, p["x"] + rr, p["y"] + rr],
                   fill=(255, 120, 30, a))
        img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))
    d = ImageDraw.Draw(img)
    # EMBER: big gold fireball with a white-hot core.
    e = world["ember"]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.ellipse([e["x"] - 30, e["y"] - 30, e["x"] + 30, e["y"] + 30],
               fill=(255, 207, 63, 89))
    img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([e["x"] - 17, e["y"] - 17, e["x"] + 17, e["y"] + 17],
              fill=hexcol(c["ember"]))
    d.ellipse([e["x"] - 8, e["y"] - 8, e["x"] + 8, e["y"] + 8], fill=(255, 255, 255))
    text(d, (e["x"], e["y"] - 34), "x%d" % world["multiplier"], 24, hexcol(c["gold"]))
    if tide.get("riding"):
        text(d, (e["x"], e["y"] + 36), "TIDE RIDE ACTIVE", 14,
             hexcol(c["horizonGlow"]))
    return d

def fmt(n):
    return "{:,}".format(n)


def draw_hud(d, world, c, m):
    s = m["SAVE_STATE"]
    # --- TOP-CENTRE score banner: wide gold-bordered band. ---
    d.rectangle([440, 10, 840, 68], fill=(13, 6, 24))
    d.rectangle([440, 10, 840, 68], outline=hexcol(c["gold"]), width=3)
    text(d, (640, 32), "SCORE %s" % fmt(world["score"]), 30, hexcol(c["gold"]))
    text(d, (640, 56), "BEST %s  ·  RUNS %d" % (fmt(world["best"]), world["runs"]),
         13, hexcol("#ffe9b0"))
    # --- LEFT-edge vertical boss column. ---
    d.rectangle([14, 96, 162, 332], fill=(13, 6, 24))
    d.rectangle([14, 96, 162, 332], outline=hexcol(c["horizon"]), width=2)
    text(d, (88, 122), "THE VOID", 17, hexcol(c["horizonGlow"]))
    text(d, (88, 144), "KING", 17, hexcol(c["horizonGlow"]))
    for i in range(m["BOSS"]["hpMax"]):
        px = 48 + i * 20
        if i < world["bossHp"]:
            diamond(d, px, 172, 8, hexcol(c["horizon"]))
        else:
            diamond_outline(d, px, 172, 8, hexcol("#7a4a3a"))
    text(d, (88, 198), "HP %d/%d" % (world["bossHp"], m["BOSS"]["hpMax"]), 15, (255, 255, 255))
    text(d, (88, 224), "NEXT: %s" % world["bossPhase"], 14, hexcol(c["gold"]))
    text(d, (88, 246), "PULL -> SPIN", 13, hexcol("#c9a3ff"))
    text(d, (88, 266), "-> DEVOUR", 13, hexcol("#c9a3ff"))
    text(d, (88, 288), "12 ROCKS", 13, hexcol("#c9a3ff"))
    text(d, (88, 308), "ON DEVOUR", 13, hexcol("#c9a3ff"))
    # --- RIGHT-edge vertical wave column. ---
    d.rectangle([1118, 96, 1266, 332], fill=(13, 6, 24))
    d.rectangle([1118, 96, 1266, 332], outline=hexcol(c["gold"]), width=2)
    text(d, (1192, 122), "WAVE %d OF %d" % (world["wave"], s["wavesTotal"]), 16, (255, 255, 255))
    text(d, (1192, 148), m["WAVE_NAMES"][world["wave"] - 1], 20, hexcol(c["gold"]))
    wt = world["waveTime"]
    text(d, (1192, 182), "%d:%02d" % (int(wt // 60), int(wt % 60)), 30, (255, 255, 255))
    text(d, (1192, 208), "WAVE ENDS", 13, hexcol("#ffe9b0"))
    text(d, (1192, 232), "NEXT WAVE IN 0:05", 13, hexcol("#ffe9b0"))
    text(d, (1192, 262), "FLARES · %d" % m["FLARES"]["incoming"], 13, hexcol("#ff8a7a"))
    text(d, (1192, 284), "INCOMING · %ds" % m["FLARES"]["countdownSeconds"], 13, hexcol("#ff8a7a"))
    text(d, (1192, 310), "TIDE EVERY 12s", 13, hexcol(c["horizonGlow"]))
    # --- BOTTOM resource strip. ---
    d.rectangle([0, 648, W, 720], fill=(13, 6, 24))
    d.line([(0, 648), (W, 648)], fill=hexcol(c["gold"]), width=2)
    # The cover rule rides at the top of the strip, on every shot.
    text(d, (640, 662), m["COVER_RULE"], 13, hexcol("#ffe9b0"))
    text_left(d, (24, 684), "LIVES", 15, (255, 255, 255))
    for i in range(max(1, world["lives"])):
        diamond(d, 92 + i * 22, 684, 8, hexcol(c["gold"]))
    text_left(d, (92 + max(1, world["lives"]) * 22 + 6, 684), "x%d" % world["lives"],
              15, hexcol(c["gold"]))
    text_left(d, (190, 684), "HULL", 15, (255, 255, 255))
    d.rectangle([250, 674, 430, 692], fill=hexcol("#3a1c2e"))
    fill = hexcol(c["horizon"]) if world["hull"] > 30 else hexcol("#ff3b30")
    d.rectangle([250, 674, 250 + round(180 * (world["hull"] / 100)), 692], fill=fill)
    text_left(d, (440, 684), "%d%%" % world["hull"], 15, (255, 255, 255))
    diamond(d, 520, 684, 9, hexcol(c["shard"]))
    text_left(d, (536, 684), "SHARDS %d" % world["shards"], 15, (255, 255, 255))
    tide = world["tide"]
    if tide["phase"] == "calm":
        tide_text = "TIDE %s IN %ds" % (tide["direction"], math.ceil(tide["t"]))
    elif tide["phase"] == "warn":
        tide_text = "TIDE SURGE IN %ds %s" % (
            math.ceil(tide["t"]), "->" if tide["direction"] == "RIGHT" else "<-")
    else:
        tide_text = "TIDE SURGE %s x2" % ("->" if tide["direction"] == "RIGHT" else "<-")
    text_left(d, (700, 684), tide_text, 15, hexcol(c["horizonGlow"]))
    text_left(d, (700, 706), "[B] BURST 10 · [O] ORBIT LOCK 5 · [T] TIDE RIDE 8",
              13, hexcol("#c9a3ff"))
    # --- Recent events, bottom-left above the strip. ---
    for i, ev in enumerate(world["events"][:2]):
        text_left(d, (24, 596 + i * 22), ev, 15, hexcol(c["gold"]))


def draw_headline(d, line, sub, c):
    f = font(64)
    d.text((640, 452), line, font=f, fill=hexcol(c["gold"]), anchor="mm",
           stroke_width=4, stroke_fill=hexcol("#1a0b2e"))
    if sub:
        text(d, (640, 500), sub, 18, hexcol("#ffe9b0"))


def draw_pick(d, world, c, m):
    # The field is already dimmed by the caller; draw the cards on top.
    text(d, (640, 120), "WAVE %d CLEARED — PICK 1 OF 3" % world["wave"], 34,
         hexcol(c["gold"]))
    text(d, (640, 158), "SCORE %s  ·  BEST %s" % (fmt(world["score"]), fmt(world["best"])),
         17, (255, 255, 255))
    cards = [
        ("WIDER SLINGSHOT", "Gravity rings +30px.", "SET BONUS: +2 CHAIN"),
        ("+1 TIDE RIDE", "Ride the surge longer.", "SET BONUS: +1 MULT /s"),
        ("STRONGER HULL", "Hull +25, max 125.", "SET BONUS: -1 ROCK DMG"),
    ]
    for i, (title, body, bonus) in enumerate(cards):
        x = 250 + i * 270
        d.rectangle([x, 220, x + 240, 440], fill=hexcol("#1a0b2e"))
        d.rectangle([x, 220, x + 240, 440], outline=hexcol(c["gold"]), width=3)
        text(d, (x + 120, 268), title, 19, hexcol(c["gold"]))
        text(d, (x + 120, 310), body, 15, (255, 255, 255))
        text(d, (x + 120, 340), bonus, 14, hexcol(c["horizonGlow"]))
        d.rectangle([x + 55, 372, x + 185, 412], fill=hexcol(c["horizon"]))
        text(d, (x + 120, 392), "TAKE IT", 17, (255, 255, 255))


def draw_gameover(d, world, c, m):
    # Title sits below the boss disc (bottom edge y 152), never through it.
    text(d, (640, 185), "GAME OVER — PLANET HIT", 44, hexcol("#ff6b5e"))
    text(d, (640, 240), "FINAL SCORE %s" % fmt(world["score"]), 34, hexcol(c["gold"]))
    d.rectangle([440, 275, 840, 505], fill=hexcol("#1a0b2e"))
    d.rectangle([440, 275, 840, 505], outline=hexcol(c["gold"]), width=3)
    for i, line in enumerate(m["LEDGER"]):
        y = 298 + i * 28
        text_left(d, (464, y), line["label"], 16, (255, 255, 255))
        d.text((816, y), fmt(line["amount"]), font=font(16), fill=hexcol(c["gold"]),
               anchor="rm")
    text(d, (640, 535), "BOSS ALIVE: THE VOID KING · HP %d/5 · MAX CHAIN x%d" % (
        world["bossHp"], world["multiplier"]), 16, hexcol("#ffe9b0"))
    text(d, (640, 563), "BEST %s · RUNS %d" % (fmt(world["best"]), world["runs"]),
         15, (255, 255, 255))
    text(d, (640, 605), "PRESS R — INSTANT RESTART", 18, hexcol(c["gold"]))


def dim(img, alpha=0.72):
    layer = Image.new("RGBA", (W, H), (13, 6, 24, int(255 * alpha)))
    return Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")


def render_shot(manifest, shot_entry):
    c = manifest["COLOURS"]
    world = shot_entry["world"]
    shot = shot_entry["shot"]
    img = Image.new("RGB", (W, H), hexcol(c["skyTop"]))
    d = ImageDraw.Draw(img)
    d = draw_sky(img, d, c)
    for p in manifest["PLANETS"]:
        locked = world["orbitLock"]["active"] and world["orbitLock"]["planet"] == p["name"]
        draw_planet(d, p, locked, c)
    draw_boss(d, world, c)
    d = draw_world(img, d, world, c, manifest)
    draw_hud(d, world, c, manifest)
    if shot == "pick":
        img = dim(img, 0.72)
        d = ImageDraw.Draw(img)
        draw_pick(d, world, c, manifest)
    elif shot == "gameover":
        img = dim(img, 0.78)
        d = ImageDraw.Draw(img)
        draw_gameover(d, world, c, manifest)
    elif shot == "tide":
        draw_headline(d, "TIDE SURGE!", "SLINGSHOT PAYS x2 — RIDE IT OR FIGHT IT", c)
    else:
        draw_headline(d, "SLINGSHOT! x%d" % world["multiplier"], None, c)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default=os.path.join(ROOT, "render-manifest.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "screenshots"))
    ap.add_argument("--quality", type=int, default=82)
    ap.add_argument("--only", default=None)
    args = ap.parse_args()
    with open(args.manifest) as f:
        manifest = json.load(f)
    os.makedirs(args.out, exist_ok=True)
    for entry in manifest["shots"]:
        if args.only and entry["shot"] != args.only:
            continue
        img = render_shot(manifest, entry)
        path = os.path.join(args.out, entry["name"])
        img.save(path, "JPEG", quality=args.quality, optimize=True)
        print("wrote %s (%d bytes)" % (path, os.path.getsize(path)))


if __name__ == "__main__":
    main()

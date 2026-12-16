"""Accent islands for the left and right bays of the hexagonal table."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from landscape import (
    bpy, ROOT, basis, tree, pool, ring, orb, cyl, flowers, lamp, lathe,
    export, random, gold, sky, rose, lilac, ivory, cos, sin, tau,
)


def dalat():
    for x, y, s in [(-.18, 1.08, .87), (.28, .47, 1.03), (.7, .06, .69)]:
        tree(x, y, s)
    pool(-.18, -.55, .02, .52, .68, 'e7c495')
    pool(-.18, -.55, .04, .46, .6, '51cdda')
    for i in range(7):
        flowers(.38 - i*.17, -.65 - i*.22, .2, [rose, lilac, ivory][i % 3])


def hoian():
    # A sampan with a woven canopy and a paper lantern at each end.
    basis(0, 0, .05, 1, 1.32)
    lathe(0, 0, 0, [(0, .85), (.21, 1.29), (.26, 1.31)], 'a5482c', 16, .31)
    pool(0, 0, .27, 1.23, .338, '632f39')
    for j in range(5):
        lathe(-.42 + j*.17, 0, .28, [(0, .13), (.29, .12), (.35, .08)],
              'd78845' if j % 2 else 'ffbf53', 10, 3)
    for x in [-.86, .86]:
        cyl(x, 0, .28, .04, .52, gold)
        orb(x, 0, .65, .16, 'ff3935', ht=1.24)
        cyl(x, 0, .63, .168, .04, 'ffe277')
    basis(0, 0)
    for i in range(4):
        pool(.61+i*.16, .48-i*.34, .01, .18, .046, '71bde9')


def dragon():
    for x, y, r in [(0, 0, .86), (-.42, 1.23, .42), (-.48, -1.25, .38)]:
        cyl(x, y, .01, r, .08, gold, 24)
        cyl(x, y, .09, r*.9, .036, '36bac3', 24)
        for i in range(9):
            a = tau*i/9
            orb(x+.36*r*cos(a), y+.36*r*sin(a), .17, .23*r, 'ff99b9', ht=1.25)
        orb(x, y, .23, .26*r, 'ffe574')
    lamp(.62, .55, .03)


def space():
    for x, y, r, color in [(0, 0, .83, 'f29162'), (-.4, 1.29, .4, sky), (-.52, -1.42, .32, rose)]:
        cyl(x, y, .01, r, .08, '51498c', 24)
        ring(x, y, .095, r*.93, .04, sky)
        orb(x, y, r*.67, r*.53, color, n=18)
        ring(x, y, r*.65, r*.77, r*.1, ivory)


for i, fn in enumerate([dalat, hoian, dragon, space]):
    basis(0, 0)
    random.seed(i)
    fn()
    obj = export(fn.__name__ + '-garden')
    obj.location.x = i * 4
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'blender' / 'gardens.blend'), compress=True)

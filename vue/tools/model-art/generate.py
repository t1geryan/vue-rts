"""Render the SVG model library and, optionally, an offline preview."""
from argparse import ArgumentParser
from json import dumps
from math import hypot
from pathlib import Path
from subprocess import check_output

SOURCE = Path(__file__).resolve().parent
ASSETS = SOURCE.parents[1] / "src" / "assets" / "models"
DIRECTIONS = {
    'n': (0, -1), 'ne': (1, -1), 'e': (1, 0), 'se': (1, 1),
    's': (0, 1), 'sw': (-1, 1), 'w': (-1, 0), 'nw': (-1, -1),
}
DIRECTION_LABELS = ('С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ')
BUILDING_VIEWS = {'0': (0, 1), '90': (-1, 0), '180': (0, -1), '270': (1, 0)}
COLORS = ('#ffd376', '#e8736b', '#b08cff', '#6fc3e8', '#f5a3d6', '#9be07a')
MODELS = {}

TEAM = ('team', 'team', 'team')
WOOD = ('#c49a69', '#9e724e', '#79543d')
DARK_WOOD = ('#a17a59', '#72503e', '#543b32')
STONE = ('#d9d7c1', '#a8aca2', '#797f79')
STEEL = ('#e6eddf', '#aebfbd', '#70848a')
DARK_STEEL = ('#a4b4b2', '#737f84', '#506167')
SKIN = ('#f4c996', '#dba67c', '#b57d63')
BOOTS = ('#767166', '#514a49', '#353538')
CLOTH = ('#f0e4c5', '#c2ad89', '#8e7b64')
LEAF = ('#82975c', '#56744d', '#365642')



def hull(mesh, rings, material, cap=True):
    """Connect layers listed from bottom to top, with the same point count."""
    for base, top in zip(rings, rings[1:]):
        count = len(base)
        for i in range(count):
            j = (i + 1) % count
            mesh.append(([base[i], base[j], top[j], top[i]], material))
    if cap:
        mesh.append((rings[-1], material))


def rect(x0, x1, y0, y1, z):
    return [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]


def box(mesh, x0, x1, y0, y1, z0, z1, material):
    hull(mesh, [rect(x0, x1, y0, y1, z0), rect(x0, x1, y0, y1, z1)], material)


def cut_rect(x, y, w, d, corner, z):
    return [(x + a, y + b, z) for a, b in [
        (-w+corner,-d), (w-corner,-d), (w,-d+corner), (w,d-corner),
        (w-corner,d), (-w+corner,d), (-w,d-corner), (-w,-d+corner),
    ]]


def cut_box(mesh, x, y, w, d, h, z, material):
    cut = min(2, w / 2, d / 2)
    hull(mesh, [cut_rect(x, y, w, d, cut, z), cut_rect(x, y, w, d, cut, z + h)], material)


def rock(mesh, x, y, w, d, h, material, tilt=0):
    hull(mesh, [
        cut_rect(x, y, w * .85, d * .86, min(w, d) * .3, 0),
        cut_rect(x, y, w, d, min(w, d) * .45, h * .36),
        cut_rect(x + tilt, y - tilt / 2, w * .60, d * .54, min(w, d) * .26, h),
    ], material)


def face(mesh, points, material):
    mesh.append((points, material))


def beam(mesh, start, end, width, material):
    """A square cross section beam, with its length in the local YZ plane."""
    _, y, z = start
    dy, dz = end[1] - y, end[2] - z
    length = hypot(dy, dz)
    # Counterclockwise rings when viewed along the beam.
    sy, sz = -dz / length * width, dy / length * width
    rings = []
    for bx, by, bz in [start, end]:
        rings.append([(bx + sx * width, by + side * sy, bz + side * sz)
                      for sx, side in [(1, 1), (1, -1), (-1, -1), (-1, 1)]])
    hull(mesh, rings, material)


def boots_and_body(mesh, role):
    for x in (-4.1, 4.1):
        box(mesh, x-2.6, x+2.6, -3, 3, 4, 12, BOOTS)
        cut_box(mesh, x, 1, 3, 4.6, 4, 0, BOOTS)
    width = 8.6 if role == 'guard' else 6.9
    hull(mesh, [
        cut_rect(0, 0, 6.3, 4.2, 1.4, 11),
        cut_rect(0, 0, width, 4.7, 1.7, 24),
        cut_rect(0, 0, width - 1, 3.7, 1.5, 27),
    ], TEAM)
    box(mesh, -6.4, 6.4, -4.6, 4.6, 12, 14.8, DARK_WOOD)
    box(mesh, -1.75, 1.75, 4.6, 5, 12.4, 14.7, STEEL)
    for sign in (-1, 1):
        arm = width+1.6
        cut_box(mesh, sign*arm, 0, 2.8, 3, 9, 15, TEAM)
        cut_box(mesh, sign*arm, .9, 2.6, 2.8, 4.1, 12, SKIN)
    cut_box(mesh, 0, 0, 4.7, 4.1, 9, 25, SKIN)
    # Front of the head, on the +Y face.
    for x in (-2.4, 2.4):
        box(mesh, x-.65, x+.65, 4.04, 4.28, 28.8, 30.3, BOOTS)


def backpack(mesh, with_cargo=False):
    cut_box(mesh, 0, -6.0, 5.7, 2.6, 11, 13, DARK_WOOD)
    if with_cargo:
        cut_box(mesh, 0, -8.1, 7.6, 3.6, 10, 19, WOOD)
        for x in (-4.8, 4.8):
            box(mesh, x-.65, x+.65, -11.85, -4.4, 20, 28, BOOTS)
        box(mesh, -4.8, 4.8, -12, -11.7, 22, 25.4, TEAM)


def worker(role, cargo=False):
    mesh = []
    boots_and_body(mesh, role)
    backpack(mesh, cargo)
    if role == 'builder':
        cut_box(mesh, 0, 0, 6.6, 5, 2, 32, TEAM)
        cut_box(mesh, 0, 0, 5.7, 4.6, 4, 34, TEAM)
        box(mesh, -5.2, 5.2, 4.55, 6.6, 32, 33.7, DARK_WOOD)
        box(mesh, -3.5, 3.5, 4.55, 5, 15, 23, CLOTH)
        beam(mesh, (9.7, 2, 7), (9.7, 7, 27), 1, WOOD)
        cut_box(mesh, 9.7, 7, 4.1, 2.9, 4.8, 25, STEEL)
    else:
        cut_box(mesh, 0, 0, 7.8, 6.6, 1.9, 32, WOOD)
        cut_box(mesh, 0, 0, 5.4, 4.5, 4.4, 34, CLOTH)
        box(mesh, -5.5, 5.5, 4.4, 4.7, 34, 35.8, TEAM)
        beam(mesh, (10.4, 1.5, 6), (10.4, 8.5, 25.5), .9, WOOD)
        hull(mesh, [
            rect(4.9, 16.7, 7.9, 9.5, 24),
            rect(7.7, 14.6, 7.9, 9.5, 27.5),
            rect(9.3, 12.3, 7.9, 9.5, 28.4),
        ], STEEL)
    return mesh


def guard():
    mesh = []
    boots_and_body(mesh, 'guard')
    for x in (-9, 9):
        cut_box(mesh, x, 0, 3.4, 3.9, 3, 23, STEEL)
    cut_box(mesh, 0, 0, 6, 5, 2.5, 29.6, DARK_STEEL)
    cut_box(mesh, 0, 0, 5.8, 4.7, 4.4, 32, STEEL)
    cut_box(mesh, 0, -.7, 1.9, 3.6, 3.8, 36, TEAM)
    # Shield, with a large painted face on the +Y side.
    hull(mesh, [rect(-11, -9, 5.5, 8.4, 6), rect(-16.6, -3.4, 5.5, 8.4, 11),
                rect(-16.6, -3.4, 5.5, 8.4, 23.7),
                rect(-15.5, -4.5, 5.5, 8.4, 25.8)], TEAM)
    box(mesh, -16.4, -3.6, 8.4, 8.65, 23.1, 24.1, STEEL)
    face(mesh, [(-10, 8.73, 14), (-12.5, 8.73, 18), (-10, 8.73, 21),
                (-7.5, 8.73, 18)], STEEL)
    box(mesh, 7.8, 11.1, 4, 7.5, 16.4, 18.2, WOOD)
    box(mesh, 6, 13.2, 4, 7, 18.2, 19.9, CLOTH)
    hull(mesh, [rect(8, 11.4, 4.7, 6.7, 19.9), rect(8, 11.4, 4.7, 6.7, 32.9),
                rect(9.55, 9.8, 5.3, 6.1, 36.4)], STEEL)
    return mesh


def archer():
    mesh = []
    backpack(mesh)
    boots_and_body(mesh, 'archer')
    cut_box(mesh, 0, -1, 5.45, 4.25, 6.5, 29, TEAM)
    hull(mesh, [cut_rect(0, -.6, 5.5, 4.8, 1.8, 34.7),
                cut_rect(0, -1.9, 2.7, 1.9, .65, 38)], TEAM)
    box(mesh, -5.7, -4.4, 4.05, 5.05, 27.6, 33.5, TEAM)
    box(mesh, 4.4, 5.7, 4.05, 5.05, 27.6, 33.5, TEAM)
    cut_box(mesh, -4, -6.3, 2.4, 2.2, 16.2, 12.8, WOOD)
    for x, z in [(-5.5, 33.5), (-3.8, 36.8), (-2.3, 32)]:
        box(mesh, x-.42, x+.42, -6.8, -6, 26, z, CLOTH)
    bow = [(9, 7, 8), (9, 11, 13), (9, 13, 20), (9, 11, 27), (9, 7, 32)]
    for a, b in zip(bow, bow[1:]):
        beam(mesh, a, b, .95, WOOD)
    beam(mesh, bow[0], bow[-1], .32, CLOTH)
    return mesh


def boat():
    mesh = []
    def profile(z, w, length, shift=0):
        points = [(-w,-length*.72), (-w*.52,-length), (w*.52,-length), (w,-length*.72),
                  (w,length*.43), (0,length), (-w,length*.43)]
        return [(x, y + shift, z) for x, y in points]
    hull(mesh, [profile(0, 5.2, 12), profile(4, 8.4, 17)], DARK_WOOD, cap=False)
    hull(mesh, [profile(4, 8.4, 17), profile(8, 9.4, 18)], TEAM, cap=False)
    face(mesh, profile(8.05, 9.4, 18), WOOD)
    for x in (-6, 6):
        box(mesh, x-.75, x+.75, -13, 10, 8.1, 9.1, TEAM)
    box(mesh, -.85, .85, -1, .8, 8, 32, DARK_WOOD)
    # Double sided, shallow solid sail.
    hull(mesh, [
        rect(-6.8, 6.8, -.7, 1, 14),
        rect(-7.4, 7.4, .1, 2.1, 18),
        rect(-6.3, 6.3, -.8, .9, 27),
        rect(-5.8, 5.8, -1, -.15, 29),
    ], TEAM)
    box(mesh, -7.3, 7.3, -1.1, -.4, 28.8, 29.6, WOOD)
    box(mesh, -.9, .9, -7.4, -6.2, 8, 13, WOOD)
    return mesh


def platform(mesh, width, depth):
    box(mesh, -width, width, -depth, depth, 0, 3, STONE)


def pitched_roof(mesh, width, depth, eave, peak, material, y=0):
    a, b, c, d = rect(-width, width, y-depth, y+depth, eave)
    left, right = (0, y-depth, peak), (0, y+depth, peak)
    for vertices in ([a,b,left], [b,c,right,left], [c,d,right], [d,a,left,right]):
        face(mesh, vertices, material)


def barracks():
    mesh = []
    platform(mesh, 21, 21)
    box(mesh, -19, 19, -19, 19, 3, 15, STONE)
    box(mesh, -19, 19, -19, 19, 15, 23, TEAM)
    for x in (-16, 16):
        for y in (-16, 16):
            box(mesh, x-4.7, x+4.7, y-4.7, y+4.7, 3, 29, STONE)
            box(mesh, x-5.1, x+5.1, y-5.1, y+5.1, 25, 31, TEAM)
            for offset_x in (-3, 3):
                for offset_y in (-3, 3):
                    a, b = x + offset_x, y + offset_y
                    box(mesh, a-1.55, a+1.55, b-1.55, b+1.55, 31, 34.5, STONE)
    box(mesh, -13, 13, -13, 13, 23, 29, STONE)
    pitched_roof(mesh, 13.6, 13.6, 29, 41, TEAM)
    box(mesh, -6, 6, 19.03, 19.4, 3.2, 16.2, DARK_WOOD)
    box(mesh, -6.8, 6.8, 19.45, 20.1, 14.7, 17.2, STEEL)
    return mesh


def warehouse():
    mesh = []
    platform(mesh, 24, 17)
    box(mesh, -21, 21, -14, 14, 3, 17, WOOD)
    box(mesh, -21, 21, -14, 14, 17, 21, TEAM)
    pitched_roof(mesh, 23.6, 16.6, 21, 32, TEAM)
    for x in (-19, 19):
        box(mesh, x-1.1, x+1.1, 14, 15, 3, 20, DARK_WOOD)
    box(mesh, -8, 8, 14.03, 14.45, 3, 15.2, DARK_WOOD)
    for x, y, h in [(-15, 18, 9), (-9, 20, 6), (16, 18, 7)]:
        cut_box(mesh, x, y, 3.6, 3.3, h, 0, WOOD)
        box(mesh, x-3.65, x+3.65, y-3.35, y+3.35, h*.45, h*.68, TEAM)
    return mesh


def market():
    mesh = []
    platform(mesh, 24, 17)
    for x in (-20, 20):
        for y in (-13, 13):
            box(mesh, x-1.3, x+1.3, y-1.3, y+1.3, 3, 24, DARK_WOOD)
    box(mesh, -20, 20, 9, 15, 3, 10, WOOD)
    box(mesh, -20, 20, 14.95, 15.4, 5.1, 9, TEAM)
    box(mesh, -23, 23, -16, 16, 21.5, 23.8, TEAM)
    hull(mesh, [rect(-23, 23, -16, 16, 23.8), rect(-19, 19, -10, 10, 29)], TEAM)
    for x in (-15, 0, 15):
        face(mesh, [(x-2.75, 16.01, 23.8), (x-2.75, 10, 29.05),
                    (x+2.75, 10, 29.05), (x+2.75, 16.01, 23.8)], CLOTH)
    for x, h in [(-13, 6), (11, 8), (17, 5)]:
        cut_box(mesh, x, 12, 3, 2.6, h, 10, STONE if x < 0 else WOOD)
    return mesh


def forest():
    mesh = []
    for x,y,w,z in [(-7,-5,7,26), (6,-3,6,23), (0,7,8,30)]:
        box(mesh, x-1.5, x+1.5, y-1.5, y+1.5, 0, z*.6, WOOD)
        hull(mesh, [
            cut_rect(x,y,w*.82,w*.82,w*.35,5),
            cut_rect(x,y,w,w,w*.4,8),
            cut_rect(x-.6,y,w*.67,w*.67,w*.3,z*.62),
            cut_rect(x-1.1,y+.3,w*.15,w*.15,.5,z),
        ], LEAF)
    return mesh


def mineral(kind):
    mesh = []
    materials = {
        'stone': ('#cfd3cc','#a5b3ae','#788b86'),
        'ore': ('#7c8992','#596370','#3f4653'),
        'gold': ('#ab9268','#796852','#544c46'),
    }
    colors = materials[kind]
    if kind == 'stone':
        rock(mesh, -3, -2, 11, 8, 10, colors, 1)
        rock(mesh, 7, 4, 6, 5, 6, colors, -2)
        rock(mesh, -7, 7, 5, 4, 4, colors, 1)
    if kind == 'ore':
        rock(mesh, -3, -2, 8, 6, 20, colors, -2)
        rock(mesh, 7, 3, 5, 5, 15, colors, 1)
        rock(mesh, -5, 8, 5, 5, 8, colors, 2)
        copper = ('#edac86','#c57860','#8d5247')
        rock(mesh, 2, 5, 4, 3, 8, copper)
        rock(mesh, 7, 7, 3, 3, 6, copper)
    if kind == 'gold':
        rock(mesh, -3, -2, 10, 8, 11, colors, 2)
        rock(mesh, 7, 5, 7, 6, 7, colors)
        gold = ('#ffe38a','#eabb52','#a56e2b')
        rock(mesh, -6, -2, 5.4, 4.4, 15.3, gold, 1)
        rock(mesh, 3, 2, 4.2, 3.7, 12, gold)
        rock(mesh, -1, 8, 4.5, 3.5, 8.4, gold, 1)
    return mesh


def register(key, name, note, category, mesh, mobile=False, colored=False):
    MODELS[key] = {'name': name, 'note': note, 'category': category, 'mesh': mesh,
                   'mobile': mobile, 'colored': colored}


register('worker', 'Рабочий', 'Широкая шляпа и кирка', 'units', worker('worker'), True, True)
register('worker-loaded', 'Рабочий с грузом', 'Тот же рабочий с ящиком за спиной', 'units', worker('worker', True), True, True)
register('builder', 'Строитель', 'Цветная кепка, фартук и молоток', 'units', worker('builder'), True, True)
register('guard', 'Мечник', 'Широкие плечи и большой щит', 'units', guard(), True, True)
register('archer', 'Лучник', 'Капюшон, высокий лук и колчан', 'units', archer(), True, True)
register('boat', 'Лодка', 'Вытянутый корпус и квадратный парус', 'units', boat(), True, True)
register('barracks', 'Казарма', 'Компактный форт с четырьмя башнями', 'buildings', barracks(), colored=True)
register('warehouse', 'Склад', 'Длинная крыша, ворота и ящики', 'buildings', warehouse(), colored=True)
register('market', 'Рынок', 'Открытый прилавок под полосатым навесом', 'buildings', market(), colored=True)
register('forest', 'Лес', 'Три угловатые кроны', 'resources', forest())
register('stone', 'Камень', 'Низкая россыпь светлых валунов', 'resources', mineral('stone'))
register('ore', 'Руда', 'Высокие тёмные обломки с жилами', 'resources', mineral('ore'))
register('gold', 'Золото', 'Приземистые золотые самородки', 'resources', mineral('gold'))


def unit_rotation(direction):
    # Back-project a compass vector through the same 2:1 grid used by the game.
    dx, dy = DIRECTIONS[direction]
    fx, fy = dx / 2 + dy, dy - dx / 2
    length = hypot(fx, fy)
    return fx / length, fy / length


def rotate(x, y, rotation):
    fx, fy = rotation
    return x * fy + y * fx, -x * fx + y * fy


def project(vertex, rotation):
    x, y, z = vertex
    x, y = rotate(x, y, rotation)
    return x - y, (x + y) * .5 - z, x + y + z


def number(n):
    return f'{n:.2f}'.rstrip('0').rstrip('.') if abs(n) > .004 else '0'


def render(mesh, rotation):
    polygons = []
    for vertices, material in mesh:
        points = [project(v, rotation) for v in vertices]
        area = sum(ax*by - ay*bx for (ax, ay, _), (bx, by, _) in zip(points, points[1:] + points[:1]))
        if area <= .001:
            continue
        ax,ay,az = vertices[0]
        bx,by,bz = vertices[1]
        cx,cy,cz = vertices[2]
        # +Z faces get more light; the two visible sides get different shades.
        nx = (by-ay)*(cz-az)-(bz-az)*(cy-ay)
        ny = (bz-az)*(cx-ax)-(bx-ax)*(cz-az)
        nz = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
        shade_x, shade_y = rotate(nx, ny, rotation)
        lighting = 0 if nz > hypot(nx, ny) else (1 if shade_x >= shade_y else 2)
        depth = sum(p[2] for p in points)/len(points)
        coords = ' '.join(f'{number(x)},{number(y)}' for x,y,_ in points)
        if material[lighting] == 'team':
            fill = 'currentColor'
            shade = (0, .17, .36)[lighting]
        else:
            fill, shade = material[lighting], 0
        polygons.append((depth, f'<polygon points="{coords}" fill="{fill}"/>' +
                         (f'<polygon points="{coords}" fill="#172126" opacity="{shade}"/>' if shade else '')))
    return ''.join(shape for depth, shape in sorted(polygons, key=lambda item: item[0]))


TILES = {
    'land': ('Суша', 'Зелёная секция под сеткой',
             '<path d="M0 -16 32 0 0 16 -32 0Z" fill="#465e43" stroke="#667a59" stroke-width=".6"/>'
             '<path d="M-16 -3 -9 -5 -4 -3M9 4 17 3 20 4" stroke="#64815a" stroke-width=".85" fill="none"/>'),
    'water': ('Вода', 'Синяя секция со светлыми волнами',
              '<path d="M0 -16 32 0 0 16 -32 0Z" fill="#3d6678" stroke="#69929f" stroke-width=".6"/>'
              '<path d="M-16 0Q-12 -3 -8 0T0 0M2 5Q6 2 10 5T18 5" stroke="#92b5bf" stroke-width=".9" fill="none"/>'),
    'fog-explored': ('Открыто ранее', 'Полупрозрачное затемнение известной секции',
                     '<path d="M0 -16 32 0 0 16 -32 0Z" fill="#141e27" opacity=".57"/>'),
    'fog-unknown': ('Неизвестно', 'Непрозрачное перекрытие неизвестной секции',
                    '<path d="M0 -16 32 0 0 16 -32 0Z" fill="#1b2530" stroke="#2a3540" stroke-width=".6"/>'),
}
ICONS = {
    'editor': ('Редактор', 'Сетка и маркер размещения',
               '<path d="M4 8 17 3l13 5v14l-13 6-13-6zM4 8l13 6 13-6M17 14v14M8 17l5 2"/>'
               '<path d="M17 12s-4-4-4-7a4 4 0 0 1 8 0c0 3-4 7-4 7z" fill="#28322a"/><circle cx="17" cy="5" r=".7"/>'),
    'win-units': ('Уничтожение', 'Победа после уничтожения вражеских юнитов',
                  '<path d="m8 26 17-17 2-5-5 2L5 23m0-4 7 7m-7 1 2 2m20-3L10 9 8 4l5 2 17 17m-7 3 7-7m-2 8-2 2"/>'),
    'win-destruction': ('Разрушение', 'Победа после уничтожения юнитов и зданий',
                        '<path d="M5 26V10h4v4h4v-4h4v4h4v-4h4v16zM12 26v-6h5v6M25 7l4-3m-4 15 5 2M19 7l-1-3"/>'),
    'win-economy': ('Экономика', 'Победа при достижении цели по золоту',
                    '<path d="m5 22 4-8h14l6 8-4 5H8zM5 22h24M12 10l4-5 4 5M16 5v8"/>'),
    'allied': ('Союз', 'Знак союзных отношений',
               '<path d="M4 15l8-6 6 3 5-3 6 6-6 10-6-1-5 1zm8-6 6 8 3-2m-11 6 5-4m1 7 4-4"/>'),
    'enemy': ('Вражда', 'Знак объявленного соперничества',
              '<path d="M10 5v23M10 7h16l-4 5 4 5H10m-6 11h11m15-19 2 2m-2 9 2-2"/>'),
    'save': ('Слот сохранения', 'Общий значок для списка сохранений',
             '<path d="M6 5h18l4 4v18H6zM11 5v8h11V5m-8 22v-9h9v9"/>'),
    'stats': ('Статистика', 'Итоги экономики и боя по сторонам',
              '<path d="M5 5v22h24M10 25v-7h4v7m4 0V13h4v12m4 0V8h4v17M9 14l6-4 5 1 6-6"/>'),
}


def symbol(key, view_box, content):
    bounds = ' '.join(map(str, view_box))
    return f'<symbol id="rts-{key}" viewBox="{bounds}">{content}</symbol>'


def save_asset(catalog, key, category, name, description, bounds, views):
    directory = ASSETS / category
    directory.mkdir(parents=True, exist_ok=True)
    rendered = [symbol(key if view == 'default' else f'{key}-{view}', bounds, art)
                for view, art in views.items()]
    (directory / f'{key}.svg').write_text(
        '<svg xmlns="http://www.w3.org/2000/svg">\n<defs>\n'
        + '\n'.join(rendered) + '\n</defs>\n</svg>\n', encoding='utf8')
    catalog[key] = {'category': category, 'name': name, 'description': description,
                    'bounds': bounds, 'views': list(views)}
    return rendered


def generate():
    catalog = {}
    symbols = []
    for key, model in MODELS.items():
        mesh, category = model['mesh'], model['category']
        if model['mobile']:
            bounds = [-28, -46, 56, 66]
            views = {view: render(mesh, unit_rotation(view)) for view in dict.fromkeys(('sw', *DIRECTIONS))}
        elif category == 'buildings':
            bounds = [-50, -62, 100, 94]
            views = {view: render(mesh, rotation) for view, rotation in BUILDING_VIEWS.items()}
        else:
            bounds = [-24, -36, 48, 52]
            views = {'default': render(mesh, (0, 1))}
        symbols.extend(save_asset(catalog, key, category, model['name'], model['note'], bounds, views))

    for key, (name, description, art) in TILES.items():
        symbols.extend(save_asset(catalog, f'tile-{key}', 'terrain', name, description,
                                  [-32, -16, 64, 32], {'default': art}))

    for key, (name, description, path) in ICONS.items():
        art = (f'<g fill="none" stroke="currentColor" stroke-width="1.8" '
               f'stroke-linejoin="round" stroke-linecap="round">{path}</g>')
        symbols.extend(save_asset(catalog, f'icon-{key}', 'icons', name, description,
                                  [0, 0, 34, 32], {'default': art}))
    (ASSETS / 'catalog.json').write_text(dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    return catalog, symbols


def preview(path, catalog, symbols):
    def sprite(key, color=None, tiny=False):
        model = catalog[key]
        view = model['views'][0]
        identifier = key if view == 'default' else f'{key}-{view}'
        category = model['category']
        field = 'data-facing' if category == 'units' else 'data-building' if category == 'buildings' else ''
        changeable = f' {field}="{key}"' if field else ''
        style = f' style="color:{color}"' if color else ''
        size = ' tiny' if tiny else ''
        x, y, w, h = model['bounds']
        return (f'<svg class="sprite{size}" viewBox="{x} {y} {w} {h}"{style} aria-hidden="true">'
                f'<use href="#rts-{identifier}" x="{x}" y="{y}" width="{w}" height="{h}"{changeable}/></svg>')

    def card(key, model):
        wet = ' water-ground' if key == 'boat' else ''
        return (f'<article class="card {model["category"]}"><div class="object-scene{wet}">'
                + sprite(key) + '</div><div class="card-label"><h3>' + model['name'] + '</h3>'
                + '<p>' + model['description'] + '</p></div></article>')

    def mini(key, model):
        base = '<use href="#rts-tile-land" width="64" height="32"/>' if key == 'tile-fog-explored' else ''
        _, _, w, h = model['bounds']
        return (f'<div class="mini"><svg aria-hidden="true" viewBox="0 0 {w} {h}">{base}'
                f'<use href="#rts-{key}" width="{w}" height="{h}"/></svg>'
                f'<div><h3>{model["name"]}</h3><p>{model["description"]}</p></div></div>')

    def button(name, value, label, active):
        return f'<button type="button" data-{name}="{value}" aria-pressed="{str(active).lower()}">{label}</button>'

    styles = check_output(
        ['node', '-p', "require('sass-embedded').compile('preview.scss').css"],
        cwd=SOURCE, encoding='utf8',
    )
    page = (SOURCE / 'preview.template.html').read_text(encoding='utf8')
    page = page.replace('@@STYLES@@', styles)
    page = page.replace('@@ATLAS@@', '<defs>\n' + '\n'.join(symbols) + '\n</defs>')
    page = page.replace('@@TEAM_BUTTONS@@', ''.join(
        button('color', color, f'<i style="background:{color}"></i>{index+1}', index == 0)
        for index, color in enumerate(COLORS)))
    page = page.replace('@@DIRECTION_BUTTONS@@', ''.join(
        button('dir', key, name, key == 'sw') for key, name in zip(DIRECTIONS, DIRECTION_LABELS)))
    page = page.replace('@@BUILDING_BUTTONS@@', ''.join(
        button('turn', key, f'{key}°', key == '0') for key in BUILDING_VIEWS))
    for category in ('units', 'buildings', 'resources', 'terrain', 'icons'):
        draw = mini if category in ('terrain', 'icons') else card
        page = page.replace(f'@@{category.upper()}@@', ''.join(
            draw(key, model) for key, model in catalog.items() if model['category'] == category))
    page = page.replace('@@COMPARE@@', ''.join(
        '<div class="side"><div class="pair">' + sprite('builder', color, tiny=True)
        + sprite('barracks', color, tiny=True) + f'</div><span><i style="background:{color}"></i>Сторона {i+1}</span></div>'
        for i, color in enumerate(COLORS)))
    assert '@@' not in page
    path.write_text(page, encoding='utf8')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path, metavar='HTML', help='also write an offline browser gallery')
    args = parser.parse_args()
    catalog, symbols = generate()
    if args.preview:
        preview(args.preview, catalog, symbols)

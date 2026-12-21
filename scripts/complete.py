"""Complete missing cities, boundaries and neighbourhoods from a fresh OSM extract and WorldPop raster.

Inputs (in /tmp/atlas):
  objects2.pickle  OSM extract: (places, boundaries, services, facilities) from iran-latest.osm.pbf
  cities.json      DB export: select id,name,province,county,geography from cities
  districts.json   DB export: select id,city,name,geography->>'cityId',geography->'point',outlined,source,estate,population,area from districts
  pop2025.tif      WorldPop R2025A constrained 100m population raster for Iran

Outputs:
  netlify/database/migrations/20261221*_complete_*.sql (new migrations only; old files stay unchanged)
  /tmp/atlas/patch.json (summary of the applied changes)
"""
from collections import defaultdict
from math import cos, radians, floor, ceil
from pathlib import Path
import json
import pickle
import re

import numpy as np
import rasterio
from rasterio.windows import Window
import shapely as geo
from shapely.affinity import scale
from scipy.spatial import cKDTree

WORK = Path('/tmp/atlas')
MIGRATIONS = Path('netlify/database/migrations')
PREFIX = '20261221'
raster = rasterio.open(WORK / 'pop2025.tif')
raster_array_shape = (raster.height, raster.width)


def key(value):
    return re.sub(r'[\s‌ـً-ٟ]', '', value.translate(str.maketrans('يکكآأۀؤ', 'یککااهو')))


def label_of(value):
    return key(value).removeprefix('محله').translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))


def area_km2(shape):
    lat = shape.representative_point().y
    return round(shape.area * 111.32 * 110.95 * cos(radians(lat)), 5)


def outline_of(shape, tolerance=0.00002):
    outline, holes = [], []
    for part in geo.get_parts(shape.simplify(tolerance)):
        outline.append([[round(lon, 5), round(lat, 5)] for lon, lat in part.exterior.coords])
        holes.append([[[round(lon, 5), round(lat, 5)] for lon, lat in ring.coords] for ring in part.interiors])
    return outline, holes


def population_of(shape):
    b = shape.bounds
    inverse = ~raster.transform
    col0, row0 = inverse * (b[0], b[3])
    col1, row1 = inverse * (b[2], b[1])
    col0 = max(0, int(floor(col0)) - 1)
    row0 = max(0, int(floor(row0)) - 1)
    col1 = min(raster_array_shape[1], int(ceil(col1)) + 1)
    row1 = min(raster_array_shape[0], int(ceil(row1)) + 1)
    if col1 <= col0 or row1 <= row0:
        return None
    window = Window(col0, row0, col1 - col0, row1 - row0)
    pixels = raster.read(1, window=window)
    rows, cols = np.nonzero(pixels > 0)
    if not len(rows):
        return None
    coords = raster.window_transform(window) * (cols + .5, rows + .5)
    inside = geo.contains_xy(shape, *coords)
    total = float(pixels[rows[inside], cols[inside]].sum())
    return round(total) if total > 1 else None


def circle(point, radius=600):
    return scale(geo.Point(*point).buffer(1, quad_segs=12), radius / (111320 * cos(radians(point[1]))), radius / 110950)


places, boundaries, services, facilities = pickle.load((WORK / 'objects2.pickle').open('rb'))
cities = json.loads((WORK / 'cities.json').read_text())
districts = json.loads((WORK / 'districts.json').read_text())
print('loaded', len(places), len(boundaries), len(cities), len(districts), flush=True)

# --- Boundary geometry index ---
shapes = geo.STRtree([geo.from_wkb(w) for _, _, _, w in boundaries])
boundary_shapes = shapes.geometries


def cleaned(shape):
    if shape is None:
        return None
    if not shape.is_valid:
        shape = shape.buffer(0)
    return None if shape.is_empty else shape


city_bounds = defaultdict(list)      # key -> [(area, index, shape)]
area_bounds = defaultdict(list)      # key -> [(area, index, shape)]
village_boundaries = []
for index, (name, place, level, wkb) in enumerate(boundaries):
    if not name:
        continue
    raw = name.strip().replace('ي', 'ی').replace('ك', 'ک')
    shape = cleaned(geo.from_wkb(wkb))
    if shape is None:
        continue
    if place in ('village', 'hamlet'):
        village_boundaries.append((index, shape))
    is_city = place in ('city', 'town') or (level == '7' and not raw.startswith(('دهستان', 'شهرستان', 'بخش', 'استان', 'روستا')))
    if is_city:
        for variant in {key(raw), key(raw.removeprefix('شهر '))}:
            city_bounds[variant].append((shape.area, index, shape))
    is_area = place in ('quarter', 'suburb', 'neighbourhood', 'city_block', 'borough') or (not place and level in ('10', '11'))
    if is_area:
        area_bounds[label_of(raw)].append((shape.area, index, shape))

# --- Existing city points and shapes ---
city_by_id = {c['id']: c for c in cities}
city_points = {c['id']: tuple(c['geography']['point']) for c in cities if c.get('geography') and c['geography'].get('point')}
used_points = list(city_points.values())

county_center = {}
county_group = defaultdict(list)
for c in cities:
    if c['id'] in city_points:
        county_group[(c['province'], c['county'])].append(city_points[c['id']])
for name, points in county_group.items():
    county_center[name] = (sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points))

place_index = defaultdict(list)
for name, kind, point in places:
    if kind in ('city', 'town'):
        place_index[key(name)].append(point)

# All OSM place nodes (from /tmp/atlas/all_places.pickle) and GeoNames populated places (IR.txt).
all_places = pickle.load((WORK / 'all_places.pickle').open('rb'))
osm_places = defaultdict(list)
for name, kind, point in all_places:
    osm_places[key(name)].append((kind, point))

geonames = defaultdict(list)
if (WORK / 'IR.txt').exists():
    with (WORK / 'IR.txt').open(encoding='utf-8') as source:
        for line in source:
            fields = line.rstrip('\n').split('\t')
            if len(fields) < 19 or fields[6] != 'P':
                continue
            entry = (fields[7], (float(fields[5]), float(fields[4])), fields[1])
            names = [fields[1]] + fields[3].split(',')
            for item in names:
                if item:
                    geonames[key(item)].append(entry)

# Coordinates confirmed by web research (Wikipedia / news) for cities missing from OSM and GeoNames.
researched = {
    key('مقاومت'): (48.1681, 30.4472),
    key('سرداران'): (48.7892, 32.0206),
    key('صالح شهر'): (48.6714, 32.2133),
    key('مزدآوند'): (60.5289, 36.1542),
    key('شهر زو'): (59.9284, 36.7462),
    key('بوستان زر'): (51.5103, 32.4947),
    key('رودیان'): (55.0028, 36.3508),
    key('شاهو'): (46.4586, 34.9408),
    key('قلعه'): (46.8964, 34.735),
    key('علی  آباد'): (56.8678, 28.36),
    key('بالاده'): (51.9422, 29.2867),
    key('خداجو(خراجو)'): (46.5306, 37.3131),
    key('بستان'): (47.9847, 31.7208),
    key('شریفیه'): (50.1532, 36.2136),
    key('بازار جمعه'): (49.1256, 37.4058),
}

# Independent source used to confirm each researched city point (Wikipedia en/fa/ar, Google Maps, arnpacc dataset).
researched_sources = {
    key('مقاومت'): 'Wikipedia en',
    key('سرداران'): 'Wikipedia en',
    key('صالح شهر'): 'Wikipedia en',
    key('مزدآوند'): 'Wikipedia en',
    key('شهر زو'): 'Google Maps',
    key('بوستان زر'): 'Wikipedia fa',
    key('رودیان'): 'Wikipedia en',
    key('شاهو'): 'Wikipedia fa',
    key('قلعه'): 'Wikipedia fa',
    key('علی  آباد'): 'Wikipedia en',
    key('بالاده'): 'Wikipedia ar',
    key('خداجو(خراجو)'): 'Wikipedia en',
    key('بستان'): 'Wikipedia en',
    key('شریفیه'): 'arnpacc dataset',
    key('بازار جمعه'): 'Wikipedia ar',
}

# Municipal zone entries of the official list that are part of a parent city.
parent_names = {'مشهد ثامن': 'مشهد', 'یزد_منطقه تاریخی': 'یزد'}

aliases = {
    'خداجو(خراجو)': ['خداجو', 'خراجو'],
    'یزد_منطقه تاریخی': [],
    'چاف و چمخاله': ['چاف و چمخاله', 'چاف', 'چمخاله'],
    'علی  آباد': ['علی آباد'],
    'شهر زو': ['شهر زو', 'زو'],
    'بالاده': ['والاشهر'],
}


def name_variants(name):
    raw = name.strip().replace('ي', 'ی').replace('ك', 'ک')
    variants = {key(raw), key(raw.removeprefix('شهر ')), key(re.sub(r'\(.*?\)', '', raw))}
    inside = re.findall(r'\(([^)]+)\)', raw)
    variants.update(key(item) for item in inside)
    variants.update(key(item) for item in aliases.get(name, []))
    return {item for item in variants if item}


def nearest_city_boundary(variants, point):
    options = []
    for variant in variants:
        for area, index, shape in city_bounds.get(variant, []):
            if area > 0.25:
                continue
            # Unnamed level-7 boundaries can be rural districts; large ones are not city limits.
            boundary_name, boundary_place, _, _ = boundaries[index]
            if not boundary_place and not boundary_name.startswith('شهر ') and area_km2(shape) > 150:
                continue
            options.append((area, index, shape))
    if not options:
        return None
    point_shape = geo.Point(*point)
    containing = [item for item in options if item[2].covers(point_shape)]
    if containing:
        return min(containing, key=lambda item: item[0])
    near = [item for item in options if item[2].distance(point_shape) < 0.01]
    if near:
        return min(near, key=lambda item: item[0])
    return None


def city_shape(info):
    holes = info.get('holes') or [[] for _ in info['outline']]
    return geo.union_all([geo.Polygon(ring, interior).buffer(0) for ring, interior in zip(info['outline'], holes)])


city_patches = {}
new_cities = []
# 1. Existing cities without an outline get one from OSM.
for c in cities:
    info = c.get('geography')
    if not info or not info.get('point') or info.get('outline'):
        continue
    point = tuple(info['point'])
    variants = name_variants(c['name']) | ({key(info['alias'])} if info.get('alias') else set())
    match = nearest_city_boundary(variants, point)
    if not match:
        continue
    _, index, shape = match
    outline, holes = outline_of(shape)
    patch = {'outline': outline, 'holes': holes, 'area': area_km2(shape)}
    population = info.get('population') or population_of(shape)
    if population:
        patch['population'] = population
    if c['id'].startswith('osm-'):
        patch['reference'] = str(boundaries[index][0])
    info.update(patch)
    city_patches[c['id']] = patch

# 2. Cities with no geography at all.
level9 = []
for index, (name, place, level, wkb) in enumerate(boundaries):
    if level == '9' and name and re.match(r'^منطقه\s', name.strip()):
        shape = cleaned(geo.from_wkb(wkb))
        if shape is not None:
            level9.append((name.strip(), shape))

for c in cities:
    if c.get('geography') and c['geography'].get('point'):
        continue
    name = c['name']
    variants = name_variants(name)
    point = None
    zone_relation = None

    def parent_zone(parent_city, matcher):
        parent_info = parent_city.get('geography') if parent_city else None
        if not parent_info or not parent_info.get('point'):
            return None
        parent_shape = city_shape(parent_info) if parent_info.get('outline') else circle(parent_info['point'], 15000)
        hits = []
        for relation_name, shape in level9:
            if matcher(relation_name) and shape.intersects(parent_shape):
                hits.append((shape.distance(geo.Point(*parent_info['point'])), shape))
        return min(hits, key=lambda item: item[0])[1] if hits else None

    # Numbered city zones such as "شیراز6" map to the matching "منطقه ۶" OSM boundary.
    zone = re.match(r'^(.+?)\s*(\d+)$', name.strip())
    if zone:
        base = zone.group(1).strip()
        number = int(zone.group(2))
        base_city = next((other for other in cities if key(other['name']) == key(base)), None)

        def matches(relation_name):
            found = re.search(r'(\d+|[۰-۹]+)\s*$', relation_name)
            if not found:
                return False
            digits = found.group(1).translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))
            return int(digits) == number

        zone_relation = parent_zone(base_city, matches)
    if name.strip() == 'مشهد ثامن':
        mashhad = next((other for other in cities if key(other['name']) == key('مشهد')), None)
        zone_relation = parent_zone(mashhad, lambda relation_name: key(relation_name) == key('منطقه ثامن'))
    source = 'OSM'
    center = county_center.get((c['province'], c['county']))
    if zone_relation is None and key(name) in researched:
        point = researched[key(name)]
        source = 'Wikipedia'
    if zone_relation is None and point is None:
        def local(other):
            if center is None:
                return True
            return ((other[0] - center[0]) ** 2 + (other[1] - center[1]) ** 2) ** .5 < 0.5

        def unused(other):
            return all(geo.Point(*other).distance(geo.Point(*u)) > 0.01 for u in used_points)

        candidates = []
        for variant in variants:
            for kind, place_point in osm_places.get(variant, []):
                if local(place_point) and unused(place_point):
                    distance = ((place_point[0] - center[0]) ** 2 + (place_point[1] - center[1]) ** 2) ** .5 if center else 0
                    candidates.append((distance, place_point, 'OSM'))
        for variant in variants:
            for kind, geo_point, title in geonames.get(variant, []):
                if local(geo_point) and unused(geo_point):
                    distance = ((geo_point[0] - center[0]) ** 2 + (geo_point[1] - center[1]) ** 2) ** .5 if center else 0
                    candidates.append((distance, geo_point, 'GeoNames'))
        if candidates:
            candidates.sort(key=lambda item: item[0])
            point, source = candidates[0][1], candidates[0][2]
    parent_city = None
    if zone_relation is None and point is None:
        zone = re.match(r'^(.+?)\s*(\d+)$', name.strip())
        base_name = zone.group(1).strip() if zone else parent_names.get(name.strip())
        if base_name:
            matches = [other for other in cities if key(other['name']) == key(base_name) and other.get('geography') and other['geography'].get('point') and other['id'] != c['id']]
            same_province = [other for other in matches if other['province'] == c['province']]
            if same_province:
                matches = same_province
            matches.sort(key=lambda other: 0 if other['county'] == c['county'] else 1)
            parent_city = matches[0] if matches else None
    if zone_relation is not None:
        outline, holes = outline_of(zone_relation)
        info = {'point': list(zone_relation.representative_point().coords[0]), 'outline': outline, 'holes': holes, 'area': area_km2(zone_relation), 'population': population_of(zone_relation), 'places': [], 'metrics': {}, 'source': 'OSM'}
    elif point:
        info = {'point': list(point), 'outline': [], 'area': None, 'population': None, 'places': [], 'metrics': {}, 'source': source}
        match = nearest_city_boundary(variants, point)
        if match:
            _, index, shape = match
            outline, holes = outline_of(shape)
            info.update(outline=outline, holes=holes, area=area_km2(shape))
            info['population'] = population_of(shape)
        else:
            info['population'] = population_of(circle(point))
    elif parent_city:
        parent_info = parent_city['geography']
        info = {'point': list(parent_info['point']), 'outline': parent_info.get('outline', []), 'area': parent_info.get('area'), 'population': None, 'places': [], 'metrics': {}, 'source': 'OSM'}
        if parent_info.get('holes'):
            info['holes'] = parent_info['holes']
    else:
        new_cities.append(name)
        continue
    used_points.append(tuple(info['point']))
    city_points[c['id']] = tuple(info['point'])
    c['geography'] = info
    city_patches[c['id']] = {k: info[k] for k in ('point', 'outline', 'holes', 'area', 'population', 'places', 'metrics', 'source') if k in info and info[k] is not None}

print('cities patched', len(city_patches), 'still without geography', new_cities, flush=True)


# Rebuild city point/polygon indexes after updates.
city_polygons = {}
city_polygon_keys = []
for c in cities:
    info = c.get('geography')
    if info and info.get('outline'):
        shape = cleaned(city_shape(info))
        if shape is not None:
            city_polygons[c['id']] = shape
            city_polygon_keys.append(c['id'])
polygon_tree = geo.STRtree([city_polygons[i] for i in city_polygon_keys])
center_keys = list(city_points)
center_array = np.array([city_points[i] for i in center_keys]) * [91, 111]
center_tree = cKDTree(center_array)
city_names = {c['id']: key(c['name']) for c in cities}

# --- Existing district knowledge ---
known = defaultdict(list)
registered = set()
for row in districts:
    city_id = row['cityId']
    if not city_id:
        continue
    registered.add((city_id, label_of(row['name'])))
    known[label_of(row['name'])].append(row['point'])

next_id = max(row['id'] for row in districts) + 1
new_districts = []
population_patches = {}
shape_cache = {}

exclude = re.compile('استانداری$|^استانداری|edited|خوابگاه|آزمایشگاه|^پایگاه|^شهرداری|^محل |^کوچه|^قبرستان|^بازار|^گذر|^بوستان |^اداره|^انبار|^مرکز|^آب منطقه|^سالاد|^مجموعه اداری|^ارتش|^مخابرات|^تامین اجتماعی|^سپاه|^صدا و سیما|^دانش|^مجموعه علم|^پلتفرم|^خیابان|^ترمینال|^شهربازی|^پارک |^ردیف|^یونیت|^فراساحل')
prefix = re.compile(r'^(روستا|دهستان|بخش|شهرستان|محدوده|ناحیه|منطقه|حریم|بافت|اراضی|پادگان|مزرعه|باغ|دانشگاه|کارخانه|زون|بیمارستان|مرز|زمین|هتل|صنعتی|شهرک صنعتی)')
estate_prefix = re.compile(r'^(شهرک|کوی|محله|مسکن|مجتمع|فاز|برزن|خانه‌های|منازل)')
facility_tree = geo.STRtree(geo.points([item[2] for item in facilities]))
village_tree = geo.STRtree([shape for _, shape in village_boundaries])


def inside_facilities(shape):
    result = []
    for position in sorted(facility_tree.query(shape, predicate='contains')):
        kind, name, coords = facilities[position]
        if not name:
            continue
        result.append([kind, name[:120], round(coords[0], 6), round(coords[1], 6)])
    return result


def assign_city(shape, center, name):
    within = polygon_tree.query(center, predicate='within')
    if len(within) == 1:
        return city_polygon_keys[within[0]], False
    if len(within) > 1:
        return None, False
    distance, nearest = center_tree.query(np.array(center.coords[0]) * [91, 111], k=2)
    if distance[0] < 3 and distance[1] > 1.5 * distance[0] and center_keys[nearest[0]] not in city_polygons and estate_prefix.match(name):
        return center_keys[nearest[0]], True
    return None, False


def city_contains(city_id, point_or_shape):
    shape = city_polygons.get(city_id)
    if shape is None:
        return False
    return shape.covers(geo.Point(point_or_shape))


for name, place, level, wkb in boundaries:
    is_area = place in ('quarter', 'suburb', 'neighbourhood', 'city_block') or (not place and level in ('10', '11'))
    if not is_area or not name:
        continue
    raw = name.strip().replace('ي', 'ی').replace('ك', 'ک')
    label = label_of(raw)
    if not re.search('[آ-ی]', label) or len(label) < 3 or key(raw) in ('مرزمحله', 'محله'):
        continue
    if label.startswith(('روستا', 'دهستان', 'شهرستان', 'بخش', 'منطقه', 'ناحیه', 'مرز', 'شهرک صنعتی', 'محدوده')):
        continue
    shape = cleaned(geo.from_wkb(wkb))
    if shape is None or not (.00000065 < shape.area < .0015):
        continue
    center = shape.representative_point()
    if any(center.distance(geo.Point(*point)) < 0.004 for point in known.get(label, [])):
        continue
    city_id, nearest_only = assign_city(shape, center, raw)
    if not city_id:
        continue
    if label == city_names[city_id] or (city_id in city_points and shape.contains(geo.Point(*city_points[city_id]))):
        continue
    if (city_id, label) in registered:
        continue
    if len(village_tree.query(shape, predicate='contains')):
        continue
    # Skip areas covering a village polygon.
    village_hits = village_tree.query(shape, predicate='intersects')
    if len(village_hits) and any(village_boundaries[i][1].area > shape.area * .5 and shape.contains(village_boundaries[i][1].representative_point()) for i in village_hits):
        continue
    outline, holes = outline_of(shape, 0.000025)
    population = population_of(shape)
    info = {'cityId': city_id, 'point': [round(center.x, 6), round(center.y, 6)], 'source': 'OSM',
            'outline': outline, 'holes': holes, 'area': area_km2(shape), 'population': population,
            'places': inside_facilities(shape), 'metrics': {}}
    if nearest_only:
        info['nearestCity'] = True
    row = {'id': next_id, 'city': city_by_id[city_id]['name'], 'name': raw, 'geography': info}
    next_id += 1
    new_districts.append(row)
    registered.add((city_id, label))
    known[label].append(info['point'])

# Place nodes as point-only areas inside or near cities.
node_cities = {}
for name, kind, point in places:
    if kind not in ('neighbourhood', 'suburb', 'quarter', 'city_block', 'borough'):
        continue
    raw = name.strip().replace('ي', 'ی').replace('ك', 'ک')
    labels = {label_of(raw)}
    if any(not re.search('[آ-ی]', label) or len(label) < 2 for label in labels):
        continue
    if exclude.search(raw) or prefix.match(raw) or labels & {''}:
        continue
    center = geo.Point(*point)
    within = polygon_tree.query(center, predicate='within')
    if len(within) == 1:
        city_id = city_polygon_keys[within[0]]
        nearest_only = False
    elif len(within) == 0:
        if len(center_keys) < 2:
            continue
        distance, nearest = center_tree.query(np.array(point) * [91, 111], k=2)
        if not (distance[0] < 2.5 and distance[1] > 1.5 * distance[0]):
            continue
        city_id = center_keys[nearest[0]]
        if city_id in city_polygons:
            continue
        nearest_only = True
    else:
        continue
    label = next(iter(labels))
    if label == city_names[city_id] or (city_id, label) in registered:
        continue
    if any(center.distance(geo.Point(*other)) < 0.015 for other in known.get(label, [])):
        continue
    if key(raw) in city_names.values():
        continue
    shape = circle(point)
    info = {'cityId': city_id, 'point': [round(point[0], 6), round(point[1], 6)], 'source': 'OSM',
            'outline': [], 'area': round(shape.area * 111.32 * 110.95 * cos(radians(point[1])), 5),
            'population': population_of(shape), 'places': [], 'metrics': {}}
    if nearest_only:
        info['nearestCity'] = True
    row = {'id': next_id, 'city': city_by_id[city_id]['name'], 'name': raw, 'geography': info}
    next_id += 1
    new_districts.append(row)
    registered.add((city_id, label))
    known[label].append(info['point'])

# Existing districts without population get a WorldPop estimate on their own geometry.
for row in districts:
    if row.get('population') is not None or not row.get('point'):
        continue
    # Only point-level rows are estimated on a 600 m circle; outlined rows keep their stored geometry.
    if row.get('outlined'):
        continue
    population = population_of(circle(row['point']))
    if population:
        population_patches[row['id']] = population

print('new districts', len(new_districts), 'population patches', len(population_patches), 'unresolved cities', new_cities, flush=True)

# --- Write migrations ---
def quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


MIGRATIONS.mkdir(exist_ok=True)
for old in MIGRATIONS.glob(f'{PREFIX}*_complete_*.sql'):
    old.unlink()

writes = 0
if city_patches:
    items = list(city_patches.items())
    for batch, offset in enumerate(range(0, len(items), 200)):
        chunk = items[offset:offset + 200]
        records = ',\n'.join(f'({quote(ident)},{quote(encode(patch))}::jsonb)' for ident, patch in chunk)
        sql = ("UPDATE cities AS target SET geography=coalesce(geography,'{}'::jsonb) || patch.data FROM (VALUES\n"
               + records + ") AS patch(id,data) WHERE target.id=patch.id;\n")
        (MIGRATIONS / f'{PREFIX}0100_complete_{batch:02d}_cities.sql').write_text(sql)
        writes += 1

if new_districts:
    for batch, offset in enumerate(range(0, len(new_districts), 200)):
        chunk = new_districts[offset:offset + 200]
        records = ',\n'.join(f"({row['id']},{quote(row['city'])},{quote(row['name'])},{quote(encode(row['geography']))}::jsonb)" for row in chunk)
        sql = 'INSERT INTO districts (id,city,name,geography) VALUES\n' + records + ';\n'
        (MIGRATIONS / f'{PREFIX}0200_complete_{batch:02d}_areas.sql').write_text(sql)
        writes += 1

if population_patches:
    items = list(population_patches.items())
    for batch, offset in enumerate(range(0, len(items), 2000)):
        chunk = items[offset:offset + 2000]
        records = ',\n'.join(f'({ident},{population})' for ident, population in chunk)
        sql = ("UPDATE districts AS target SET geography=jsonb_set(target.geography,'{population}',to_jsonb(patch.population)) FROM (VALUES\n"
               + records + ") AS patch(id,population) WHERE target.id=patch.id;\n")
        (MIGRATIONS / f'{PREFIX}0300_complete_{batch:02d}_population.sql').write_text(sql)
        writes += 1

summary = {'cityPatches': len(city_patches), 'newCitiesGeo': [c['id'] for c in cities if c.get('geography') and c['geography'].get('point') and c['id'] in city_patches and (c['geography'].get('outline') or c['geography'].get('source'))],
           'newDistricts': len(new_districts), 'populationPatches': len(population_patches),
           'unresolved': new_cities, 'files': writes}
(WORK / 'patch.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2))
(WORK / 'new_districts.json').write_text(json.dumps(new_districts, ensure_ascii=False))
print('migrations written', writes, json.dumps({k: v for k, v in summary.items() if k != 'newCitiesGeo'}, ensure_ascii=False))

#!/usr/bin/env python3
"""Bake public/scene.json from local OpenStreetMap API map XML extracts."""

import argparse
import json
import subprocess
import xml.etree.ElementTree as ET
from math import isfinite
from pathlib import Path

BOUNDS = [[-37.706, 144.796], [-37.634, 144.887]]
ROADS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified',
         'living_street', 'service', 'track', 'pedestrian', 'footway', 'cycleway', 'path'}
LAND = {'grass', 'meadow', 'farmland', 'residential', 'industrial', 'commercial', 'orchard', 'construction'}
AIRPORT = {'stopway': 'stopways', 'jet_bridge': 'bridges', 'hangar': 'hangars'}


def tags(element):
    return {tag.attrib['k']: tag.attrib['v'] for tag in element.findall('tag')}


def road_class(highway, data):
    main = highway.removesuffix('_link')
    if main in {'footway', 'cycleway', 'path', 'pedestrian'}:
        return 'crossing' if data.get('footway') == 'crossing' and data.get('crossing:markings') != 'no' else 'path'
    if main in {'service', 'track'}:
        return {'parking_aisle': 'parking-aisle', 'driveway': 'aisle'}.get(data.get('service'), 'service')
    return (
        'highway' if main in {'motorway', 'trunk'}
        else 'main' if main in {'primary', 'secondary', 'tertiary'}
        else 'local'
    )


def number(data, field, fallback):
    try:
        value = float(data.get(field, '').removesuffix(' m'))
    except ValueError:
        return fallback
    return value if isfinite(value) and value > 0 else fallback


def road(way, data, coords):
    bridge = data.get('bridge', 'no') != 'no'
    try:
        level = max(-5, min(5, int(data.get('layer', int(bridge)))))
    except ValueError:
        level = int(bridge)
    tunnel = data.get('tunnel', 'no')
    if level < 0 or (tunnel not in {'no', 'building_passage'} and level == 0):
        return None
    covered = tunnel != 'no' or data.get('covered') == 'yes'
    kind = road_class(way, data)
    one_way = data.get('oneway', 'yes' if way == 'motorway' or data.get('junction') == 'roundabout' else 'no')
    assumed = {'highway': 2 if one_way != 'no' else 4, 'main': 2, 'local': 2}.get(kind, 1)
    lanes = min(12, int(number(data, 'lanes', assumed)))
    nominal = {'highway': lanes * 3.55 + 1.8, 'main': lanes * 3.35 + .9,
               'local': lanes * 2.85 + .45, 'service': lanes * 3.15 + .6,
               'parking-aisle': 5.6, 'aisle': 3.4, 'path': 2.15, 'crossing': 2.75}[kind]
    width = round(min(80, number(data, 'width', nominal)), 2)
    return [kind, width, lanes, int(one_way in {'yes', '-1', '1'}), level, coords[::-1] if one_way == '-1' else coords,
            'covered' if covered else 'bridge' if bridge else '']


def extract(paths):
    nodes, ways, gate_labels = {}, {}, {}
    tree_nodes, approach_lights = {}, {}
    holding_nodes, holding_positions = set(), {}
    for path in paths:
        root = ET.parse(path).getroot()
        for node in root.findall('node'):
            coord = [round(float(node.attrib['lat']), 6), round(float(node.attrib['lon']), 6)]
            nodes[node.attrib['id']] = coord
            data = tags(node)
            if data.get('aeroway') == 'parking_position' and data.get('ref'):
                gate_labels[data['ref']] = coord
            elif data.get('natural') == 'tree':
                tree_nodes[node.attrib['id']] = coord
            elif data.get('navigationaid') == 'als':
                approach_lights[node.attrib['id']] = coord
            elif data.get('aeroway') == 'holding_position':
                holding_nodes.add(node.attrib['id'])
        for way in root.findall('way'):
            ways[way.attrib['id']] = way

    layers = {name: [] for name in (
        'land', 'woods', 'treeRows', 'water', 'streams', 'roads', 'airport',
        'taxiways', 'stopways', 'stands', 'bridges', 'hangars', 'terminals', 'towers', 'buildings', 'parking',
        'parkingSpaces',
    )}
    for way in ways.values():
        data = tags(way)
        refs = [ref.attrib['ref'] for ref in way.findall('nd')]
        if len(refs) < 2 or any(ref not in nodes for ref in refs):
            continue
        coords = [nodes[ref] for ref in refs]
        closed = len(refs) > 3 and refs[0] == refs[-1]
        aeroway = data.get('aeroway')
        natural = data.get('natural')
        landuse = data.get('landuse')
        highway = data.get('highway', '')

        if aeroway == 'aerodrome' and data.get('icao') == 'YMML' and closed:
            layers['airport'].append(coords)
        elif aeroway == 'terminal' and closed:
            layers['terminals'].append([data.get('ref', ''), number(data, 'height', 14), coords])
        elif aeroway == 'parking_position' and not closed:
            layers['stands'].append(coords)
            if data.get('ref'):
                gate_labels.setdefault(data['ref'], coords[-1])
        elif aeroway == 'tower':
            layers['towers'].append([number(data, 'height', 32), coords])
        elif aeroway == 'taxiway':
            ref = data.get('ref', '')
            layers['taxiways'].append([ref, round(number(data, 'width', 23 if ref else 17), 2), coords])
            for index, node in enumerate(refs):
                if node in holding_nodes:
                    holding_positions[node] = [coords[index], coords[max(0, index - 1)], coords[min(index + 1, len(coords) - 1)]]
        elif aeroway in AIRPORT:
            layers[AIRPORT[aeroway]].append(coords)
        elif natural == 'water' and closed:
            layers['water'].append(coords)
        elif data.get('waterway') in {'river', 'stream', 'creek'}:
            layers['streams'].append([data['waterway'], coords])
        elif natural in {'wood', 'scrub'} and closed:
            layers['woods'].append(coords)
        elif natural == 'tree_row':
            layers['treeRows'].append(coords)
        elif landuse in LAND and closed:
            layers['land'].append([landuse, coords])
        elif data.get('leisure') in {'park', 'golf_course'} and closed:
            layers['land'].append(['grass', coords])
        elif data.get('amenity') == 'parking' and closed and data.get('parking') not in {'underground', 'multi-storey'}:
            layers['parking'].append([data.get('orientation', ''), coords])
        elif data.get('amenity') == 'parking_space' and closed and data.get('level', '0') == '0':
            layers['parkingSpaces'].append(coords)
        elif highway.removesuffix('_link') in ROADS:
            record = road(highway, data, coords)
            if record:
                layers['roads'].append(record)
        elif 'building' in data and data['building'] not in {'no', 'roof'} and closed:
            height = number(data, 'height', number(data, 'building:levels', 0) * 3.2)
            layers['buildings'].append([round(height, 1), data.get('building:colour', ''), coords])

    if not all(layers[key] for key in ('airport', 'taxiways', 'terminals')):
        raise ValueError('Extracts must include the complete Melbourne Airport footprint.')
    return {
        'bounds': BOUNDS,
        'gateLabels': sorted(gate_labels.items()),
        'trees': list(tree_nodes.values()),
        'approachLights': list(approach_lights.values()),
        'holdingPositions': list(holding_positions.values()),
        **layers,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('osm', type=Path, nargs='+')
    args = parser.parse_args()
    scene = extract(args.osm)
    here = Path(__file__).resolve().parent
    output = subprocess.run(
        ['node', here / 'parking-layout.mjs'],
        input=json.dumps(scene, separators=(',', ':')),
        text=True,
        stdout=subprocess.PIPE,
        check=True,
    ).stdout
    baked = json.loads(output)
    detail = {'parkingMarkings': baked.pop('parkingMarkings', [])}
    public_dir = here.parent / 'public'
    out = public_dir / 'scene.json'
    out_detail = public_dir / 'scene-detail.json'
    out.write_text(json.dumps(baked, separators=(',', ':')), encoding='utf-8')
    out_detail.write_text(json.dumps(detail, separators=(',', ':')), encoding='utf-8')
    print(f'Wrote {out.relative_to(out.parents[1])} ({out.stat().st_size:,} bytes)')
    print(f'Wrote {out_detail.relative_to(out_detail.parents[1])} ({out_detail.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Bake public/scene.json from local OpenStreetMap API map XML extracts."""

import argparse
import json
import xml.etree.ElementTree as ET
from math import isfinite
from pathlib import Path

BOUNDS = [[-37.706, 144.796], [-37.634, 144.887]]
ROADS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified'}
LAND = {'grass', 'meadow', 'farmland', 'residential', 'industrial', 'commercial', 'orchard', 'construction'}
AIRPORT = {'taxiway': 'taxiways', 'stopway': 'stopways', 'jet_bridge': 'bridges', 'hangar': 'hangars'}
DETAIL_BOUNDS = [[-37.691, 144.826], [-37.652, 144.861]]


def tags(element):
    return {tag.attrib['k']: tag.attrib['v'] for tag in element.findall('tag')}


def road_class(highway):
    main = highway.removesuffix('_link')
    return (
        'highway' if main in {'motorway', 'trunk'}
        else 'main' if main in {'primary', 'secondary', 'tertiary'}
        else 'local'
    )


def height(data, fallback):
    try:
        value = float(data.get('height', '').removesuffix(' m'))
    except ValueError:
        return fallback
    return value if isfinite(value) and value > 0 else fallback


def extract(paths):
    nodes, ways, gate_labels = {}, {}, {}
    tree_nodes, approach_lights = {}, {}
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
        for way in root.findall('way'):
            ways[way.attrib['id']] = way

    layers = {name: [] for name in (
        'land', 'woods', 'treeRows', 'water', 'streams', 'roads', 'airport',
        'taxiways', 'stopways', 'stands', 'bridges', 'hangars', 'terminals', 'towers', 'buildings', 'parking',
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
            layers['terminals'].append([data.get('ref', ''), height(data, 14), coords])
        elif aeroway == 'parking_position' and not closed:
            layers['stands'].append(coords)
            if data.get('ref'):
                gate_labels.setdefault(data['ref'], coords[-1])
        elif aeroway == 'tower':
            layers['towers'].append([height(data, 32), coords])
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
        elif data.get('amenity') == 'parking' and closed and data.get('parking') != 'underground':
            layers['parking'].append(coords)
        elif highway.removesuffix('_link') in ROADS and data.get('tunnel') != 'yes':
            layers['roads'].append([road_class(highway), coords])
        elif highway == 'service' and data.get('service') != 'driveway' and any(
            all(low <= value <= high for value, low, high in zip(point, *DETAIL_BOUNDS))
            for point in coords
        ):
            layers['roads'].append(['service', coords])
        elif 'building' in data and data['building'] not in {'no', 'roof'} and closed:
            layers['buildings'].append(coords)

    if not all(layers[key] for key in ('airport', 'taxiways', 'terminals')):
        raise ValueError('Extracts must include the complete Melbourne Airport footprint.')
    return {
        'bounds': BOUNDS,
        'gateLabels': sorted(gate_labels.items()),
        'trees': list(tree_nodes.values()),
        'approachLights': list(approach_lights.values()),
        **layers,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('osm', type=Path, nargs='+')
    args = parser.parse_args()
    scene = extract(args.osm)
    out = Path(__file__).resolve().parents[1] / 'public' / 'scene.json'
    out.write_text(json.dumps(scene, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'Wrote {out.relative_to(out.parents[1])} ({out.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()

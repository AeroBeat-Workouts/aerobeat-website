"""Compare real report-page captures with existing candidates; never update references."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('actual', type=Path)
parser.add_argument('reference', type=Path)
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--states', nargs='+', default=['anonymous-context', 'validation', 'owned-profile-prefill', 'submitted-receipt'])
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
metrics = []
for state in args.states:
    actual = Image.open(args.actual / f'{state}.png').convert('RGB')
    reference = Image.open(args.reference / f'{state}.png').convert('RGB')
    if actual.size != reference.size:
        raise SystemExit(f'{state}: dimensions changed {actual.size} != {reference.size}; no resizing')
    channels = ImageChops.difference(actual, reference).split()
    mask = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2]).point(lambda p: 255 if p > 40 else 0)
    different = mask.histogram()[255]
    total = actual.width * actual.height
    percent = different * 100 / total
    diff = actual.copy()
    diff.paste((255, 0, 0), mask=mask)
    diff_path = args.out / f'{state}-diff.png'
    diff.save(diff_path)
    metrics.append({'state': state, 'reference': str(args.reference / f'{state}.png'), 'actual': str(args.actual / f'{state}.png'), 'width': actual.width, 'height': actual.height, 'channelThreshold': 40, 'masks': [], 'different': different, 'compared': total, 'percent': percent, 'thresholdPercent': 5, 'pass': percent <= 5, 'diff': str(diff_path)})
    print(f'{state}: {percent:.4f}% ({different}/{total}), channel>40, no masks, threshold5%')
(args.out / 'metrics.json').write_text(json.dumps(metrics, indent=2) + '\n')
raise SystemExit(0 if all(m['pass'] for m in metrics) else 1)

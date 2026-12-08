const views = {
  west: ['Mountain against sky', 'Preserved b3040b2 versus frozen fifth: exact matching head (0, 1.6, 0), yaw 90°, pitch 5°, FOV 70°, dimensions and full per-eye positions/projections/viewports/view-projection matrices. Before time 18s versus after 20s is deliberate, not a same-state or pixel-fidelity golden.'],
  lateral: ['Translated mountain view', 'Preserved b3040b2 versus frozen fifth: exact matching head (2, 1.6, 0), yaw 90°, pitch 5°, FOV 70°, dimensions and full per-eye positions/projections/viewports/view-projection matrices. Before time 18s versus after 20s is deliberate, not a same-state or pixel-fidelity golden.'],
  front: ['Isolated front', 'Current fifth normal standing-pruned rock front+sides only; slope, waterfall and mist excluded. Existing rock-only bounds/visibility fit is independently applied to current geometry, NOT same-camera or pixel-aligned to BEFORE. Not a reconstructed FULL closed model.'],
  side: ['Isolated side', 'Current fifth normal standing-pruned rock front+sides only; slope, waterfall and mist excluded. Independently fitted rock-only diagnostic outside the standing camera contract, NOT camera-exact/pixel-aligned or a closed-shell claim.'],
  top: ['Isolated top', 'Current fifth normal standing-pruned rock front+sides only; slope, waterfall and mist excluded. Inherited sphere fit to current rock-only bounds, NOT camera-exact/pixel-aligned to BEFORE. Elevated TOP can expose intentional outside-standing-envelope omissions; this is not a FULL closed model.']
};
const selector = document.querySelector('#view'), comparison = document.querySelector('#comparison');
function updateView() {
  const key = selector.value, [label, note] = views[key];
  document.querySelector('#camera-note').textContent = note;
  for (const phase of ['before', 'after']) {
    const src = `images/${phase}-${key}.png`;
    document.querySelector(`#${phase}-img`).src = src;
    document.querySelector(`#${phase}-img`).alt = `${phase === 'before' ? 'Before: preserved prior qualified b3040b2' : 'After: locally qualified 3e739df frozen fifth, final job471 native capture'}: ${label}, native stereo`;
    document.querySelector(`#${phase}-link`).href = src;
  }
}
selector.addEventListener('change', updateView);
for (const button of document.querySelectorAll('button[data-mode]')) button.addEventListener('click', () => {
  comparison.dataset.mode = button.dataset.mode;
  for (const peer of document.querySelectorAll('button[data-mode]')) peer.setAttribute('aria-pressed', String(peer === button));
});
updateView();

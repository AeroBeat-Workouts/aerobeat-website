const views = {
  west: ['Mountain against sky', 'Prior b3040b2 versus accepted iteration 11: matching actual stereo eye positions, view-projection matrices and 70° vertical field of view at head (0, 1.6, 0), yaw 90°, pitch 5°. Scene time differs (18s before / 20s after); this is not a same-state pixel golden.'],
  lateral: ['Translated mountain view', 'Prior b3040b2 versus accepted iteration 11: matching actual stereo eye positions, view-projection matrices and 70° vertical field of view at head (2, 1.6, 0), yaw 90°, pitch 5°. Scene time differs (18s before / 20s after); this is not a same-state pixel golden.'],
  front: ['Isolated front', 'Both sources include the connected western slope. Each asset is independently fitted to its own bounds; camera distance and scale differ. Not camera-exact or pixel-aligned.'],
  side: ['Isolated side', 'Each asset is independently fitted to its own bounds. Inspect coherent stone depth, rooted contact and joined slope, not pixel alignment. These cameras are not exact matches.'],
  top: ['Isolated top', 'Each asset is independently fitted to its own bounds, not camera-exact or pixel-aligned. Conservatively pruned crown and open backing are intentional; inspection views do not imply a closed solid.']
};
const selector = document.querySelector('#view'), comparison = document.querySelector('#comparison');
function updateView() {
  const key = selector.value, [label, note] = views[key];
  document.querySelector('#camera-note').textContent = note;
  for (const phase of ['before', 'after']) {
    const src = `images/${phase}-${key}.png`;
    document.querySelector(`#${phase}-img`).src = src;
    document.querySelector(`#${phase}-img`).alt = `${phase === 'before' ? 'Before: prior qualified b3040b2' : 'After: accepted art iteration 11 / 50ed679'}: ${label}, native stereo`;
    document.querySelector(`#${phase}-link`).href = src;
  }
}
selector.addEventListener('change', updateView);
for (const button of document.querySelectorAll('button[data-mode]')) button.addEventListener('click', () => {
  comparison.dataset.mode = button.dataset.mode;
  for (const peer of document.querySelectorAll('button[data-mode]')) peer.setAttribute('aria-pressed', String(peer === button));
});
updateView();

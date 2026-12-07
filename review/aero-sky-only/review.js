const views = {
  west: ['Mountain against sky', 'Exact same world camera and 70° vertical field of view. This is an intentional before/after art change, not a pixel-fidelity comparison.'],
  lateral: ['Translated mountain view', 'Exact same camera translated 2m right, at 1.6m eye height, with a 70° vertical field of view.'],
  front: ['Isolated front', 'Each asset is framed to its own full bounds. The after asset includes the whole connected western slope, so scale and camera distance differ.'],
  side: ['Isolated side', 'Each asset is framed to its own full bounds. Inspect depth, the foot material and the joined slope, not pixel alignment.'],
  top: ['Isolated top', 'Each asset is framed to its own full bounds. The top and rear are intentionally pruned outside the play-area viewing envelope.']
};
const selector = document.querySelector('#view'), comparison = document.querySelector('#comparison');
function updateView() {
  const key = selector.value, [label, note] = views[key];
  document.querySelector('#camera-note').textContent = note;
  for (const phase of ['before', 'after']) {
    const src = `images/${phase}-${key}.png`;
    document.querySelector(`#${phase}-img`).src = src;
    document.querySelector(`#${phase}-img`).alt = `${phase === 'before' ? 'Before' : 'After'}: ${label}, native stereo`;
    document.querySelector(`#${phase}-link`).href = src;
  }
}
selector.addEventListener('change', updateView);
for (const button of document.querySelectorAll('button[data-mode]')) button.addEventListener('click', () => {
  comparison.dataset.mode = button.dataset.mode;
  for (const peer of document.querySelectorAll('button[data-mode]')) peer.setAttribute('aria-pressed', String(peer === button));
});
updateView();

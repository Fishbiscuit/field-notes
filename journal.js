export const storageKey = 'field-notes-rain-garden-v1';
export const maxSelection = 8;

const samples = [
  {
    id: 'fern', title: 'Three drops on a fern',
    text: 'At the east gate, three clear beads sat in the curl of a thumb-long fern frond. The outer bead slipped onto a brick when the gate clicked shut.',
    sample: true,
  },
  {
    id: 'ripples', title: 'Rings under the footbridge',
    text: 'From the second plank, I watched drops from a rusted bolt strike the pool. One ring nudged a yellow leaf sideways, then disappeared against the stone lip.',
    sample: true,
  },
  {
    id: 'wall', title: 'A snail at the drain',
    text: 'At the low wall, a snail no wider than my thumbnail crossed the pale mortar. Its silver trail bent around a patch of moss and ended beside the square drain.',
    sample: true,
  },
];

// Replace only untouched samples from the original walk. Keep edits and deletions.
const originalSamples = {
  fern: ['Fern after rain', 'A fresh frond was unrolling beside the path. Water caught in the folds even after the stones had dried.'],
  ripples: ['Ripples under the bridge', 'Drops fell from the underside of the railing. Each made a ring that met the next one halfway across the pool.'],
  wall: ['Moss on the low wall', 'The shaded wall was bright with moss. The side facing the path was dry and pale.'],
};

export function newJournal() {
  return {
    notes: samples.map(note => ({ ...note })),
    selected: [],
    draft: '',
    draftSource: '',
  };
}

export function loadJournal(storage) {
  const saved = storage.getItem(storageKey);
  if (!saved) return newJournal();
  const journal = JSON.parse(saved);
  if (!Array.isArray(journal.notes) || journal.notes.some(note =>
    !note || ['id', 'title', 'text'].some(key => typeof note[key] !== 'string')
  ) || !Array.isArray(journal.selected) || typeof journal.draft !== 'string') {
    throw new Error('Unrecognized journal format');
  }
  journal.notes = journal.notes.map(note => {
    const original = originalSamples[note.id];
    if (note.sample && original?.[0] === note.title && original[1] === note.text) {
      return { ...samples.find(sample => sample.id === note.id) };
    }
    return note;
  });
  const selected = new Set(journal.selected);
  journal.selected = journal.notes.filter(note => selected.has(note.id)).slice(0, maxSelection).map(note => note.id);
  journal.draftSource = ['cloud', 'edited'].includes(journal.draftSource) ? journal.draftSource : '';
  return journal;
}

export function selectedObservations(journal) {
  const selected = new Set(journal.selected);
  return journal.notes.filter(note => selected.has(note.id));
}

function escapeMarkdown(text) {
  return text.replace(/[\\`*_{}\[\]()#+.!|<>~\-]/g, '\\$&');
}

export function exportMarkdown(journal) {
  const observations = journal.notes.flatMap(note => [
    '### ' + escapeMarkdown(note.title),
    ...(note.sample ? ['*Fictional sample observation*'] : []),
    '> ' + escapeMarkdown(note.text).replace(/\n/g, '\n> '),
  ]);
  return [
    '# The Rain Garden',
    '*Started from a fictional sample walk.*',
    ...(journal.draft.trim() ? ['## Walk narrative', escapeMarkdown(journal.draft.trim())] : []),
    '## Observations',
    ...observations,
  ].join('\n\n') + '\n';
}

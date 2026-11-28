import { cloudConfigured, deviceAvailability, draftInCloud, titleOnDevice } from './ai.js';
import { exportMarkdown, loadJournal, maxSelection, newJournal, selectedObservations, storageKey } from './journal.js';
const sketchByNote = {
  fern: new URL('./art/fern.webp', import.meta.url).href,
  ripples: new URL('./art/ripples.webp', import.meta.url).href,
  wall: new URL('./art/snail.webp', import.meta.url).href,
};

const byId = id => document.getElementById(id);
const cards = byId('cards');
const editor = byId('editor');
const confirmation = byId('confirmation');
const title = byId('note-title');
const observation = byId('note-text');
const organize = byId('organize');
const draft = byId('draft');
const generate = byId('generate');
const deviceStatus = byId('device-status');
const cloudStatus = byId('cloud-status');
const noteError = byId('note-error');
let journal = newJournal();
let storageReadable = true;
let storageWritable = true;
let editing;
let editSession = 0;
let draftRevision = 0;
let organizing = false;
let generating = false;
let availability = 'checking';

try {
  journal = loadJournal(localStorage);
} catch {
  storageReadable = false;
  byId('storage-status').textContent = 'Saved notes could not be read. Export any changes before closing.';
}

function save() {
  if (!storageReadable) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(journal));
    storageWritable = true;
    byId('storage-status').textContent = '';
  } catch {
    storageWritable = false;
    byId('storage-status').textContent = 'This browser could not save your changes. Export before closing.';
  }
  renderNoteCount();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderNoteCount() {
  const count = journal.notes.length;
  const storage = storageReadable && storageWritable ? 'Stored in this browser' : 'Export to keep changes';
  byId('count').textContent = (count === 1 ? '1 note' : count + ' notes') + ' · ' + storage;
}

function renderNotes(focusId, added = false) {
  const selected = new Set(journal.selected);
  cards.replaceChildren();
  byId('empty').hidden = journal.notes.length > 0;
  renderNoteCount();
  for (const note of journal.notes) {
    const slot = element('li', '', 'card-slot');
    const card = element('article', '', 'card');
    if (added && focusId === note.id) card.classList.add('card-added');
    const top = element('div', '', 'card-top');
    const order = element('span', note.sample ? 'Sample note' : 'Field note', 'card-label');
    const edit = element('button', 'Edit', 'quiet');
    edit.type = 'button';
    edit.setAttribute('aria-label', 'Edit ' + note.title);
    edit.addEventListener('click', () => openNote(note));
    top.append(order, edit);
    const pick = element('label', '', 'pick');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selected.has(note.id);
    checkbox.setAttribute('aria-label', 'Select ' + note.title + ' for cloud draft');
    const scope = element('span', '', 'note-scope');
    const updateScope = () => {
      scope.textContent = checkbox.checked ? 'Selected for review' : 'Excluded from cloud draft';
    };
    updateScope();
    checkbox.addEventListener('change', () => {
      if (checkbox.checked && journal.selected.length >= maxSelection) {
        checkbox.checked = false;
        byId('note-message').textContent = 'Choose up to ' + maxSelection + ' notes for one narrative.';
        return;
      }
      journal.selected = checkbox.checked ? [...journal.selected, note.id] : journal.selected.filter(id => id !== note.id);
      byId('note-message').textContent = '';
      updateScope();
      save();
      renderSelection();
    });
    pick.append(checkbox, document.createTextNode('Select for cloud draft'));
    const heading = element('h3', note.title);
    const content = element('div', '', 'card-content');
    const copy = element('div', '', 'card-copy');
    copy.append(heading, element('p', note.text, 'note-text'));
    content.append(copy);
    if (note.sample && Object.hasOwn(sketchByNote, note.id)) {
      const sketch = element('img', '', 'card-sketch');
      sketch.src = sketchByNote[note.id];
      sketch.alt = '';
      sketch.width = 124;
      sketch.height = 104;
      content.append(sketch);
    }
    const selection = element('div', '', 'card-selection');
    selection.append(pick, scope);
    card.append(top, content, selection);
    slot.append(card);
    cards.append(slot);
    if (focusId === note.id) edit.focus();
  }
  renderSelection();
}

function cloudUnavailable() {
  if (!navigator.onLine) return 'You’re offline. Reconnect to send notes, or write in Walk draft.';
  if (!cloudConfigured) return 'Cloud drafting isn’t set up for this copy of Field Notes. You can write and export your draft.';
  return '';
}

function renderSelection() {
  const count = journal.selected.length;
  byId('selection').textContent = count === 1 ? '1 note selected' : count + ' notes selected';
  generate.disabled = generating || count === 0;
  byId('draft-link').textContent = count ? 'Go to draft · ' + count + ' selected' : 'Go to draft';
  byId('confirm-action').disabled = !byId('confirm-review').hidden && Boolean(cloudUnavailable());
  byId('confirm-status').textContent = cloudUnavailable();
}

function setDeviceStatus() {
  if (organizing) return;
  const messages = {
    checking: 'Checking for Chrome’s on-device model…',
    unavailable: 'Chrome’s on-device title tool is unavailable in this browser. Enter a title or leave it blank.',
    downloadable: 'Chrome can download its model when you request a title.',
    downloading: 'Chrome is downloading the model.',
    available: 'You can request a title after writing your note.',
  };
  deviceStatus.textContent = messages[availability] || messages.unavailable;
  organize.disabled = organizing || !observation.value.trim() ||
    !['available', 'downloadable', 'downloading'].includes(availability);
}

function openNote(note) {
  editing = note;
  editSession++;
  byId('editor-heading').textContent = note ? 'Edit note' : 'Add a note';
  byId('delete-note').hidden = !note;
  title.value = note?.title || '';
  observation.value = note?.text || '';
  noteError.textContent = '';
  observation.removeAttribute('aria-invalid');
  setDeviceStatus();
  editor.showModal();
}

function confirmAction(heading, copy, button, outgoing) {
  byId('confirm-heading').textContent = heading;
  byId('confirm-copy').textContent = copy;
  const review = byId('confirm-review');
  review.hidden = !outgoing;
  if (outgoing) {
    const included = new Set(outgoing.map(note => note.id));
    const local = journal.notes.filter(note => !included.has(note.id));
    byId('confirm-notes').replaceChildren(...outgoing.map(note => {
      const item = element('li', '');
      item.append(element('strong', note.title), element('p', note.text));
      return item;
    }));
    byId('confirm-local').open = false;
    byId('confirm-local').hidden = local.length === 0;
    byId('confirm-local-heading').textContent = local.length + (local.length === 1
      ? ' unselected note stays in this browser' : ' unselected notes stay in this browser');
    byId('confirm-local-notes').replaceChildren(...local.map(note => element('li', note.title)));
  }
  byId('confirm-action').textContent = button;
  renderSelection();
  return new Promise(resolve => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const finish = (event, accepted) => {
      event.preventDefault();
      listeners.abort();
      confirmation.close();
      resolve(accepted);
    };
    confirmation.addEventListener('submit', event => finish(event, event.submitter?.value === 'confirm'), options);
    confirmation.addEventListener('cancel', event => finish(event, false), options);
    confirmation.showModal();
  });
}

byId('new-note').addEventListener('click', () => openNote());
byId('cancel').addEventListener('click', () => editor.close());
observation.addEventListener('input', () => {
  noteError.textContent = '';
  observation.removeAttribute('aria-invalid');
  setDeviceStatus();
});
organize.addEventListener('click', async () => {
  const text = observation.value.trim();
  const previousTitle = title.value;
  const currentEdit = editSession;
  organizing = true;
  organize.disabled = true;
  deviceStatus.textContent = 'Preparing Chrome’s on-device model…';
  try {
    const suggestion = await titleOnDevice(text, progress => {
      if (organizing) deviceStatus.textContent = 'Downloading Chrome’s model… ' + Math.round(progress * 100) + '%';
    });
    const unchanged = editor.open && editSession === currentEdit &&
      title.value === previousTitle && observation.value.trim() === text;
    if (unchanged) title.value = suggestion.replace(/\s+/g, ' ').slice(0, 72);
    deviceStatus.textContent = unchanged
      ? 'Title suggested on this device. You can edit it.'
      : 'Title generated on this device. Request it again for the current text.';
  } catch {
    deviceStatus.textContent = 'Chrome could not suggest a title on this device. Try again or enter your own.';
  } finally {
    organizing = false;
    availability = await deviceAvailability();
    organize.disabled = !observation.value.trim() ||
      !['available', 'downloadable', 'downloading'].includes(availability);
  }
});

byId('note-form').addEventListener('submit', event => {
  event.preventDefault();
  const text = observation.value.trim();
  if (!text) {
    noteError.textContent = 'Write something you noticed before saving.';
    observation.setAttribute('aria-invalid', 'true');
    observation.focus();
    return;
  }
  const isNew = !editing;
  const note = { id: editing?.id || crypto.randomUUID(), title: title.value.trim() || 'Untitled note', text, sample: editing?.sample ?? false };
  if (editing) journal.notes = journal.notes.map(existing => existing.id === note.id ? note : existing);
  else journal.notes.push(note);
  save();
  editor.close();
  renderNotes(note.id, isNew);
  byId('note-message').textContent = 'Note saved.';
});

byId('delete-note').addEventListener('click', async () => {
  if (!editing) return;
  const id = editing.id;
  if (!await confirmAction('Delete this note?', 'This removes the note from your walk and any current selection.', 'Delete note')) return;
  journal.notes = journal.notes.filter(note => note.id !== id);
  journal.selected = journal.selected.filter(selected => selected !== id);
  save();
  editor.close();
  renderNotes();
  byId('new-note').focus();
  byId('note-message').textContent = 'Note deleted.';
});

function renderDraft() {
  const labels = { cloud: 'Generated in cloud', edited: 'Cloud draft, edited' };
  byId('draft-source').textContent = labels[journal.draftSource] || '';
}

draft.value = journal.draft;
draft.addEventListener('input', () => {
  draftRevision++;
  journal.draft = draft.value;
  journal.draftSource = journal.draft && journal.draftSource ? 'edited' : '';
  save();
  renderDraft();
});

generate.addEventListener('click', async () => {
  const paper = byId('draft-paper');
  paper.classList.remove('draft-delivered');
  const notes = selectedObservations(journal).map(({ id, title, text }) => ({ id, title, text }));
  const oldDraft = draft.value;
  const revision = draftRevision;
  const copy = 'If you send, Google’s Gemini service receives the selected titles and note text shown below.' +
    (oldDraft.trim() ? ' A successful result will replace your current draft.' : '');
  if (!await confirmAction('Review before sending', copy, 'Send to Gemini', notes)) return;
  const unavailable = cloudUnavailable();
  if (unavailable) {
    cloudStatus.textContent = unavailable;
    return;
  }
  generating = true;
  renderSelection();
  cloudStatus.textContent = 'Checking access and requesting a cloud draft…';
  try {
    const narrative = await draftInCloud(notes);
    if (draftRevision !== revision) {
      cloudStatus.textContent = 'A cloud result arrived while you were editing. Your current draft was kept.';
      return;
    }
    draft.value = journal.draft = narrative.slice(0, 10_000);
    journal.draftSource = 'cloud';
    save();
    renderDraft();
    paper.classList.add('draft-delivered');
    cloudStatus.textContent = 'Cloud draft ready. Edit it in Walk draft, then export.';
  } catch (error) {
    cloudStatus.textContent = cloudUnavailable() || (error?.code === 'field-notes/app-check'
      ? 'Field Notes couldn’t verify access. No notes were sent. Try again or write in Walk draft.'
      : 'Gemini couldn’t return a draft. Your current draft is still here. Try again or keep writing.');
  } finally {
    generating = false;
    renderSelection();
  }
});

byId('export').addEventListener('click', () => {
  const blob = new Blob([exportMarkdown(journal)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'field-notes-rain-garden.md';
  link.click();
  byId('export-status').textContent = 'Markdown download requested. Check your browser’s downloads.';
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
});

function updateNetwork() {
  if (!generating) cloudStatus.textContent = cloudUnavailable();
  renderSelection();
}

window.addEventListener('online', updateNetwork);
window.addEventListener('offline', updateNetwork);
renderNotes();
renderDraft();
updateNetwork();
deviceAvailability().then(result => {
  availability = result;
  if (!organizing) setDeviceStatus();
});

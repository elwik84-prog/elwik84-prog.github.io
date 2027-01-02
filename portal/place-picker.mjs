// Turns a text box into a location search that reports the driving distance.
const words = {
  en: { finding: 'Working out the distance…', far: m => m + ' miles away. Elwira travels up to 30 miles, so please ask first.', ok: (m, p) => m + ' miles each visit · ' + p + ' travel', none: 'No match. Try a postcode.', down: 'Distance is unavailable just now. Elwira will confirm travel.' },
  pl: { finding: 'Obliczam odległość…', far: m => m + ' mil. Elwira dojeżdża do 30 mil, więc najpierw zapytaj.', ok: (m, p) => m + ' mil na wizytę · dojazd ' + p, none: 'Brak wyników. Spróbuj kodu pocztowego.', down: 'Odległość jest chwilowo niedostępna. Elwira potwierdzi dojazd.' },
};
const call = async (action, data) => {
  const r = await fetch('/portal/api/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'same-origin' });
  if (!r.ok) throw new Error('Unavailable');
  return r.json();
};
export const travelReady = () => call('travel-ready', {}).then(r => r.ready === true, () => false);

export function placePicker(input, { lang = 'en', onMiles }) {
  const w = words[lang === 'pl' ? 'pl' : 'en'];
  const list = document.createElement('ul'), note = document.createElement('span');
  list.id = input.id + '-places'; list.className = 'place-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
  note.className = 'place-note'; note.setAttribute('role', 'status');
  const box = document.createElement('span'); box.className = 'place-box';
  input.before(box); box.append(input, list); box.after(note);
  for (const [k, v] of Object.entries({ role: 'combobox', autocomplete: 'off', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': list.id })) input.setAttribute(k, v);
  let timer, turn = 0, at = -1, places = [];
  const close = () => { list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const mark = n => {
    at = (n + places.length) % places.length;
    [...list.querySelectorAll('[role=option]')].forEach((o, i) => o.setAttribute('aria-selected', String(i === at)));
    input.setAttribute('aria-activedescendant', list.id + '-' + at);
  };
  const choose = async place => {
    const mine = ++turn; clearTimeout(timer); input.value = place.text; close(); note.textContent = w.finding;
    try {
      const { miles, tooFar } = await call('travel-distance', { id: place.id });
      if (mine !== turn) return;
      note.textContent = tooFar ? w.far(miles) : w.ok(miles, '£' + (Math.round(miles * 50) / 100).toFixed(2));
      onMiles(tooFar ? null : miles, place.text);
    } catch { if (mine === turn) { note.textContent = w.down; onMiles(null, place.text); } }
  };
  input.addEventListener('input', () => {
    const mine = ++turn; clearTimeout(timer); note.textContent = ''; onMiles(null, input.value);
    if (input.value.trim().length < 3) return close();
    timer = setTimeout(async () => {
      try {
        const found = (await call('travel-places', { input: input.value, lang })).places;
        if (mine !== turn) return;
        places = found; at = -1;
        list.replaceChildren(...places.map((p, i) => {
          const o = document.createElement('li'); o.id = list.id + '-' + i; o.textContent = p.text;
          o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false');
          o.addEventListener('click', e => { e.preventDefault(); choose(p); });
          return o;
        }));
        const credit = document.createElement('li'); credit.className = 'place-credit'; credit.setAttribute('role', 'presentation'); credit.textContent = 'Google Maps'; list.append(credit);
        if (places.length) { list.hidden = false; input.setAttribute('aria-expanded', 'true'); } else { close(); note.textContent = w.none; }
      } catch { if (mine === turn) { close(); note.textContent = w.down; } }
    }, 300);
  });
  input.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(at < 0 ? places.length - 1 : at - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(places[Math.max(0, at)]); }
    else if (e.key === 'Escape') close();
  });
  // Keep the box focused while a suggestion is pressed. Some phones blur it anyway, so close a moment later.
  list.addEventListener('mousedown', e => e.preventDefault());
  let leaving;
  input.addEventListener('blur', () => { leaving = setTimeout(close, 400); });
  input.addEventListener('focus', () => clearTimeout(leaving));
}

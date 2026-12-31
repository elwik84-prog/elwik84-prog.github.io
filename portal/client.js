const app = document.getElementById('app');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const esc = escapeHtml;
const api = async (action, data = {}) => {
  const response = await fetch('/portal/api/' + action, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    credentials: 'same-origin',
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Request failed'), { status: response.status });
  return result;
};
const showError = error => {
  let box = document.getElementById('error');
  if (!box) { box = document.createElement('p'); box.id = 'error'; box.className = 'error'; box.setAttribute('role', 'alert'); app.append(box); }
  box.textContent = error.message;
};
const field = (label, name, value = '', type = 'text', extra = '') =>
  '<label>' + esc(label) + '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" required ' + extra + '></label>';
const note = '<p class="notice">Development preview. Use fictional information only. This service is not approved for real pupil records.</p>';
const agreementText = record => {
  const s = record.snapshot;
  return [
    'Piano lesson agreement', 'Version: ' + s.version, 'Tutor: ' + s.tutor,
    'Business address: ' + s.businessAddress, 'Business email: ' + s.businessEmail,
    'Customer: ' + s.customer, 'Customer email: ' + s.email, 'Guardian: ' + (s.guardian ? 'Yes' : 'No'),
    'Location: ' + s.location, 'First lesson: ' + s.firstDate, 'Schedule: ' + s.schedule,
    'Minutes per visit: ' + s.duration, 'Lesson fee per visit: £' + s.fee,
    'Travel per visit: £' + s.travel, 'Total agreed: £' + s.total,
    'Payment: ' + s.payment, 'Cancellation arrangements: ' + s.cancellation,
    'Supervision: ' + s.supervision, '', ...s.terms, '',
    'Signature: ' + (record.signer || 'Unsigned'), 'Signed at (UTC): ' + (record.signedAt || 'Unsigned'),
    'Early start expressly requested: ' + (record.earlyStart ? 'Yes' : 'No'), 'Agreement SHA-256: ' + record.hash,
  ].join('\n');
};
const download = record => {
  const blob = new Blob([agreementText(record)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'piano-lesson-agreement.txt'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const home = () => {
  app.innerHTML = '<h1>Lesson agreement portal</h1>' + note +
    '<section><h2>Try signing</h2><p>Open a fictional agreement, review its terms and sign it electronically.</p>' +
    '<button id="demo">Open sample agreement</button></section>' +
    '<section><h2>Owner workspace</h2><p>Manage invitations and record completed lessons.</p>' +
    '<a class="button" href="/portal/owner">Owner sign-in</a></section>';
  document.getElementById('demo').onclick = async event => {
    event.target.disabled = true;
    try { const r = await api('demo-invite'); location.href = '/portal/sign#token=' + r.invite; }
    catch (e) { showError(e); event.target.disabled = false; }
  };
};
const renderSign = async () => {
  const invite = new URLSearchParams(location.hash.slice(1)).get('token');
  history.replaceState(null, '', '/portal/sign');
  app.innerHTML = '<h1>Review your agreement</h1>' + note;
  if (!invite) { showError(new Error('Open the original invitation link to review the agreement.')); return; }
  try {
    let record = await api('read', { token: invite });
    const s = record.snapshot;
    const rows = [
      ['Tutor', s.tutor], ['Business address', s.businessAddress], ['Business email', s.businessEmail],
      ['Customer', s.customer], ['Location', s.location], ['First lesson', s.firstDate],
      ['Schedule', s.schedule], ['Minutes per visit', s.duration], ['Lesson fee per visit', '£' + s.fee],
      ['Travel per visit', '£' + s.travel], ['Total agreed', '£' + s.total],
      ['Payment', s.payment], ['Cancellation arrangements', s.cancellation], ['Supervision', s.supervision],
    ];
    app.innerHTML += '<section><h2>Lesson details</h2><dl>' + rows.map(([a,b]) =>
      '<dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd>').join('') + '</dl><h2>Terms</h2>' +
      s.terms.map(t => '<p>' + esc(t) + '</p>').join('') +
      '<p class="muted">Version ' + esc(s.version) + ' · SHA-256 ' + esc(record.hash) + '</p></section>';
    const finish = () => {
      const form = document.getElementById('sign-form');
      if (form) form.remove();
      const section = document.createElement('section');
      section.innerHTML = '<h2>Agreement signed</h2><p>Signed by ' + esc(record.signer) + ' at ' +
        esc(record.signedAt) + '.</p><button id="download">Download signed copy</button>';
      app.append(section); document.getElementById('download').onclick = () => download(record);
    };
    if (record.signedAt) return finish();
    app.innerHTML += '<form id="sign-form"><h2>Electronic signature</h2>' +
      field('Type your full name', 'signer') +
      '<label><input type="checkbox" name="accept" required>I intend to sign and accept this agreement.</label>' +
      (s.guardian ? '<label><input type="checkbox" name="authority" required>I am the parent or guardian and have authority to agree for the child.</label>' : '') +
      (record.requiresEarlyStart ? '<label><input type="checkbox" name="earlyStart" required>I expressly request lessons to start within the cancellation period. I understand the right to cancel may end once the service is fully performed where the law permits.</label>' : '') +
      '<button type="submit">Sign agreement</button></form>';
    document.getElementById('sign-form').onsubmit = async event => {
      event.preventDefault();
      const f = new FormData(event.target);
      const button = event.target.querySelector('button'); button.disabled = true;
      try {
        record = await api('sign', { token: invite, signer: f.get('signer'), accept: f.has('accept'),
          authority: f.has('authority'), earlyStart: f.has('earlyStart') });
        finish();
      } catch (e) { showError(e); button.disabled = false; }
    };
  } catch (e) { showError(e); }
};
const login = () => {
  app.innerHTML = '<h1>Owner sign-in</h1>' + note + '<form id="login">' +
    field('Private owner access key', 'key', '', 'password', 'autocomplete="current-password"') +
    '<button>Sign in</button></form>';
  document.getElementById('login').onsubmit = async event => {
    event.preventDefault();
    try { await api('login', { key: new FormData(event.target).get('key') }); await owner(); }
    catch (e) { showError(e); }
  };
};
const owner = async () => {
  let data;
  try { data = await api('list'); }
  catch (e) { if (e.status === 401) return login(); throw e; }
  const signed = data.agreements.filter(a => a.signedAt);
  const minutes = data.visits.reduce((sum, v) => sum + v.minutes, 0);
  app.innerHTML = '<h1>Owner workspace</h1>' + note +
    '<section><h2>Teaching summary</h2><p>' + data.visits.length + ' completed visits · ' +
    (minutes / 60).toFixed(2) + ' teaching hours</p></section>' +
    '<section><h2>Agreements</h2><p>After signing, download the signed copy and provide it to the customer privately.</p><div id="agreements"></div></section>' +
    '<form id="create"><h2>Create invitation</h2><p>Enter fictional details for this preview. The invitation link is shown once for manual sharing.</p><div class="grid">' +
    field('Customer name', 'customer', 'Demo Parent') + field('Customer email', 'email', 'parent@example.invalid', 'email') +
    field('Tutor or business name', 'tutor', 'Demo Piano Tutor') + field('Business email', 'businessEmail', 'tutor@example.invalid', 'email') +
    field('Business address', 'businessAddress', 'Demo business address') + field('Lesson location', 'location', 'Demo teaching room') +
    field('First lesson date', 'firstDate', new Date(Date.now() + 21 * 86400000).toISOString().slice(0,10), 'date') +
    field('Schedule and weeks', 'schedule', 'Four Mondays at 10:00') +
    field('Minutes per visit', 'duration', '60', 'number', 'min="1" max="480"') +
    field('Lesson fee per visit (£)', 'fee', '40', 'number', 'min="0" step="0.01"') +
    field('Travel per visit (£)', 'travel', '0', 'number', 'min="0" step="0.01"') +
    field('Total agreed (£)', 'total', '160', 'number', 'min="0" step="0.01"') +
    field('Payment terms', 'payment', 'Pay after each visit') +
    field('Cancellation arrangements', 'cancellation', 'Contact the tutor promptly. No late fee.') +
    field('Supervision and handover', 'supervision', 'Parent remains on premises') +
    '</div><label><input type="checkbox" name="guardian" checked>Customer is a parent or guardian</label>' +
    '<button>Create invitation</button><p id="invite-result" class="muted"></p></form>' +
    '<form id="visit"><h2>Record a completed visit</h2><label>Signed agreement<select name="id" required>' +
    '<option value="">Select agreement</option>' + signed.map(a => '<option value="' + esc(a.id) + '">' + esc(a.customer) + '</option>').join('') +
    '</select></label>' + field('Visit date', 'date', new Date().toISOString().slice(0,10), 'date') +
    field('Actual teaching minutes', 'minutes', '60', 'number', 'min="1" max="480"') +
    '<label>Progress and next steps<textarea name="progress" maxlength="1000" required></textarea></label>' +
    '<button>Save visit</button></form><section><h2>Visit history</h2><div id="visits"></div></section>' +
    '<button id="logout">Sign out</button>';
  const list = document.getElementById('agreements');
  for (const a of data.agreements) {
    const article = document.createElement('article');
    article.innerHTML = '<strong>' + esc(a.customer) + '</strong><p class="muted">' +
      (a.revokedAt ? 'Revoked' : a.signedAt ? 'Signed ' + esc(a.signedAt) : 'Awaiting signature') + '</p>' +
      '<button class="copy">Download agreement</button>' + (!a.signedAt && !a.revokedAt ? '<button class="revoke">Revoke invitation</button>' : '');
    article.querySelector('.copy').onclick = async () => {
      try { download(await api('detail', { id: a.id })); } catch (e) { showError(e); }
    };
    const revoke = article.querySelector('.revoke');
    if (revoke) revoke.onclick = async () => {
      if (!confirm('Revoke this invitation?')) return;
      try { await api('revoke', { id: a.id }); await owner(); } catch (e) { showError(e); }
    };
    list.append(article);
  }
  if (!data.agreements.length) list.textContent = 'No agreements yet.';
  const history = document.getElementById('visits');
  for (const v of data.visits) {
    const a = data.agreements.find(x => x.id === v.agreement_id);
    const row = document.createElement('article');
    row.textContent = v.visit_date + ' · ' + (a?.customer || 'Agreement') + ' · ' + v.minutes + ' minutes · ' + v.progress;
    history.append(row);
  }
  if (!data.visits.length) history.textContent = 'No completed visits yet.';
  document.getElementById('create').onsubmit = async event => {
    event.preventDefault();
    const form = new FormData(event.target), values = Object.fromEntries(form);
    values.guardian = form.has('guardian');
    try {
      const r = await api('create', values);
      const result = document.getElementById('invite-result');
      const input = document.createElement('input'); input.readOnly = true;
      input.value = location.origin + '/portal/sign#token=' + r.invite;
      result.replaceChildren(document.createTextNode('Copy this private invitation now. It expires ' + r.expires + '.'), input);
    } catch (e) { showError(e); }
  };
  document.getElementById('visit').onsubmit = async event => {
    event.preventDefault();
    try { await api('visit', Object.fromEntries(new FormData(event.target))); await owner(); }
    catch (e) { showError(e); }
  };
  document.getElementById('logout').onclick = async () => {
    try { await api('logout'); login(); } catch (e) { showError(e); }
  };
};
const page = document.body.dataset.page;
if (page === 'sign') renderSign();
else if (page === 'legacy') owner().catch(showError);
else home();

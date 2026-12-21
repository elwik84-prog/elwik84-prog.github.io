// Named Telegram data templates, kept in step with Mission Control's telegram_cards.py.
const templates = {
  post: ["done", "Post update", "Post", [["group", "📍", "Group"], ["status", "✅", "Status"], ["date", "📅", "Date"]]],
  job: ["results", "Job", "Job opportunity", [["employer", "🏢", "Employer"], ["salary", "💷", "Salary"], ["location", "📍", "Location"]]],
  application: ["summary", "Application", "Application update", [["employer", "🏢", "Employer"], ["stage", "📍", "Stage"], ["next_action", "➡️", "Next action"]]],
  listing: ["results", "Listing", "Listing", [["price", "💷", "Price"], ["availability", "📦", "Availability"], ["location", "📍", "Location"]]],
  message: ["alert", "Message", "New message", [["sender", "👤", "From"], ["preview", "💬", "Message"]]],
  activity: ["summary", "Activity", "Activity update", [["event", "📌", "Event"], ["timestamp", "📅", "Time"], ["details", "📝", "Details"]]],
  report: ["summary", "Report", "Report", [["totals", "📊", "Totals"], ["outcomes", "✅", "Outcomes"], ["exceptions", "⚠️", "Exceptions"]]],
  approval: ["action", "Approval", "Approval needed", [["action", "📌", "Action"], ["details", "📝", "Details"]]],
  reminder: ["alert", "Reminder", "Reminder", [["task", "📌", "Task"], ["deadline", "📅", "Due"], ["action", "➡️", "Action"]]],
  problem: ["problem", "Problem", "Problem reported", [["issue", "🔴", "Issue"], ["impact", "📍", "Impact"], ["recovery", "➡️", "Recovery"]]],
};

const kinds = {
  done: ['✅', 'DONE'], action: ['⚠️', 'ACTION NEEDED'], question: ['❓', 'QUESTION'],
  summary: ['📋', 'SUMMARY'], results: ['🔎', 'RESULTS'], review: ['🛒', 'REVIEW'],
  alert: ['🔔', 'ALERT'], problem: ['🔴', 'PROBLEM'], help: ['ℹ️', 'HELP'], applied: ['✅', 'APPLIED'],
};

const value = (data, key) => ['string', 'number'].includes(typeof data[key]) ? String(data[key]).trim() : '';

export function templateSpec(name, data = {}) {
  if (!Object.hasOwn(templates, name)) throw new Error('Unknown Telegram template');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError('Invalid template data');
  let [kind, note, title, fields] = templates[name];
  const status = value(data, 'status').toLowerCase();
  const pending = name === 'post' && ['pending', 'pending approval', 'awaiting approval', 'waiting for admin approval'].includes(status);
  const failed = name === 'post' && ['failed', 'declined', 'removed'].includes(status);
  if (pending) kind = 'alert';
  if (failed) kind = 'problem';
  const facts = fields.filter(([key]) => value(data, key)).map(([key, emoji, label]) =>
    [key === 'status' && pending ? '⏳' : key === 'status' && failed ? '🔴' : emoji, label + ': ' + value(data, key)]);
  const url = value(data, 'url');
  if (/^https?:\/\/[^\s()<>]+$/.test(url)) facts.push(['🔗', '[' + (value(data, 'link_label') || 'View details') + '](' + url + ')']);
  return { kind, note, title: value(data, 'title') || title, facts, detail: value(data, 'detail') };
}

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => escape(s).replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const inline = (s) => {
  const match = String(s).match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s()]+)\)$/);
  return match ? `<a href="${attr(match[2])}">${escape(match[1])}</a>` : escape(s);
};

// Render the compact cards used by website alerts. Telegram captions remain separate.
export function renderTemplate(spec) {
  const [icon, kind] = kinds[spec.kind] || kinds.alert;
  const lines = [`${icon} <b>${kind}</b>` + (spec.note ? ' · ' + escape(spec.note) : '')];
  if (spec.title) lines.push(`<b>${escape(spec.title)}</b>`);
  if (spec.subtitle) lines.push(escape(spec.subtitle));
  for (const [emoji, text] of spec.facts || []) lines.push(escape(emoji) + ' ' + inline(text));
  if (spec.detail) lines.push(`<blockquote expandable>${escape(spec.detail)}</blockquote>`);
  if (spec.footer) lines.push(`<i>${escape(spec.footer)}</i>`);
  return lines.join('\n');
}

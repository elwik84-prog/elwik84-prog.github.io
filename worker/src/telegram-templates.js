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
  const cut = (text, size) => String(text).length <= size ? String(text) : String(text).slice(0, size - 1).replace(/[\uD800-\uDBFF]$/, '') + '…';
  const lines = [`${icon} <b>${kind}</b>` + (spec.note ? ' · ' + escape(cut(spec.note, 80)) : '')];
  if (spec.title) lines.push(`<b>${escape(cut(spec.title, 200))}</b>`);
  if (spec.subtitle) lines.push(escape(cut(spec.subtitle, 200)));
  const facts = (spec.facts || []).slice(0, 30).map(([emoji, text]) => escape(cut(emoji, 8)) + ' ' + inline(cut(text, 600)));
  const footer = spec.footer ? `<i>${escape(cut(spec.footer, 300))}</i>` : '';
  while (facts.length && [...lines, ...facts, footer].filter(Boolean).join('\n').length > 3990) facts.pop();
  lines.push(...facts);
  let detail = spec.detail ? cut(spec.detail, 3500) : '';
  const quote = () => detail ? `<blockquote expandable>${escape(detail)}</blockquote>` : '';
  while (detail && [...lines, quote(), footer].filter(Boolean).join('\n').length > 4000) {
    detail = detail.length > 100 ? cut(detail, Math.max(20, Math.floor(detail.length * 0.8))) : '';
  }
  return [...lines, quote(), footer].filter(Boolean).join('\n');
}

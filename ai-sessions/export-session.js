// Writes the prompts and answers of a Claude Code session to a Markdown file, word for word.
//   node ai-sessions/export-session.js OUTPUT.md SESSION.jsonl [EARLIER-COPY.jsonl ...]
// Earlier copies are other recordings of the same conversation, made before a message
// was taken back. Prompts that exist only there go into a separate section.
'use strict';
const fs = require('fs');
const path = require('path');

const [output, main, ...copies] = process.argv.slice(2);
if (!main) {
  console.error('Usage: node export-session.js OUTPUT.md SESSION.jsonl [EARLIER-COPY.jsonl ...]');
  process.exit(1);
}

// Private data that must not reach a public repository.
const SECRETS = {
  email: /[\w.+-]+@[\w-]+(\.[\w-]+)+/g,
  token: /\b(gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[\w-]{10,}|eyJ[\w-]{10,}\.[\w-]+\.[\w-]+)/g,
  password: /\b(password|passwd|şifre|parola|token|secret|api[_ ]?key)\b["']?\s*[:=]\s*["']?[^\s"'|]{4,}/gi,
};
const removed = [];
function clean(text, where) {
  for (const [kind, pattern] of Object.entries(SECRETS)) {
    text = text.replace(pattern, () => { removed.push(`${kind} in ${where}`); return `[${kind} removed]`; });
  }
  return text;
}

// Returns [{ id, time, text, source, answers: [{ time, text, error }] }] in recorded order.
function readSession(file) {
  const prompts = [];
  const offered = new Set(); // button texts that Claude suggested
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    if (row.isSidechain) continue;
    const add = (id, text, source) => prompts.push({ id, time: row.timestamp, text, source, answers: [] });

    if (row.type === 'assistant') {
      for (const part of row.message.content) {
        if (part.type === 'text' && prompts.length) {
          prompts[prompts.length - 1].answers.push({ time: row.timestamp, text: part.text, error: row.isApiErrorMessage });
        }
        if (part.type === 'tool_use' && Array.isArray(part.input.actions)) {
          for (const { label, line: detail } of part.input.actions) {
            if (label) offered.add(label).add(`${label}\n${(detail || '').replace(/\.$/, '')}`);
          }
        }
      }
    } else if (row.type === 'user' && !row.isMeta && !row.isCompactSummary) {
      const content = row.message.content;
      if (Array.isArray(content) && content.some((part) => part.type === 'tool_result')) continue;
      const text = typeof content === 'string' ? content
        : content.map((part) => (part.type === 'text' ? part.text : `[${part.type}]`)).join('\n');
      const human = row.origin && row.origin.kind === 'human';
      if (human) add(row.uuid, text, offered.has(text.trim().replace(/\.$/, '')) ? 'button' : 'typed');
      else if (text.startsWith('Something went wrong while you were working')) add(row.uuid, text, 'app');
    } else if (row.type === 'attachment' && row.attachment.type === 'queued_command' &&
               row.attachment.origin && row.attachment.origin.kind === 'human') {
      add(row.attachment.source_uuid, row.attachment.prompt, 'typed'); // sent while Claude was working
    }
  }
  return prompts;
}

const clock = (time) => new Date(time).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' });
const SOURCE = {
  typed: '',
  button: ' (answer button; the button text was suggested by Claude)',
  app: ' (sent by the app after an error, not typed)',
};

function section(prompt, title) {
  let fence = '~~~~';
  while (prompt.text.includes(fence)) fence += '~';
  const out = [`## ${title} · ${clock(prompt.time)}`, '', `**Prompt**${SOURCE[prompt.source]}`, '',
    `${fence}text`, clean(prompt.text, title), fence, ''];
  for (const { time, text, error } of prompt.answers) {
    out.push(`**${error ? 'Error message' : 'Claude'}** · ${clock(time)}`, '',
      ...clean(text, title).split('\n').map((l) => (l ? `> ${l}` : '>')), '');
  }
  if (prompt.answers.length === 0) out.push('*No answer was recorded.*', '');
  return out;
}

const prompts = readSession(main);
const known = new Set(prompts.map((p) => p.id));
const extra = [];
for (const file of copies) {
  for (const prompt of readSession(file)) {
    if (!known.has(prompt.id)) { known.add(prompt.id); extra.push(prompt); }
  }
}

const number = (path.basename(output).match(/\d+/) || ['01'])[0];
const out = [`# AI session ${number}: Claude Code`, '',
  'Exported by `export-session.js` from the session file that Claude Code recorded. Prompts and answers are',
  'word for word; nothing is summarised. Times are Turkish time (UTC+3). Tool calls, their output and reports',
  'between agents are left out. Answers that followed an agent report stand under the last prompt before it.', ''];
prompts.forEach((prompt, i) => out.push(...section(prompt, `Prompt ${i + 1}`)));
if (extra.length) {
  out.push('# Prompts that were taken back', '',
    'These were sent in the same conversation and later rewound, so they are only in earlier copies of the recording.', '');
  extra.sort((a, b) => a.time.localeCompare(b.time));
  extra.forEach((prompt, i) => out.push(...section(prompt, `Rewound prompt ${i + 1}`)));
}
fs.writeFileSync(output, out.join('\n').trimEnd() + '\n');
console.log(`${prompts.length} prompts, ${extra.length} rewound; removed: ${removed.length ? removed.join(', ') : 'nothing'}`);

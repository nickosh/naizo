import type { NaizoDatabase } from '../../../src/index';

export interface NaizoDbSpan {
  index: number;
  fullLength: number;
  openTag: string;
  body: string;
  closeTag: string;
}

const NAIZODB_SURGICAL_RE =
  /<!---?>|<!--[\s\S]*?--!?>|(<script(?=[>\s/])(?:[^>"']|"[^"]*"|'[^']*')*(?<=[\s/"'])id\s*=\s*(?:"naizodb"|'naizodb'|naizodb(?=[>\s/]))(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/script(?=[>\s/])[^>]*>)|<(script|style|title|textarea)(?=[>\s/])(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\4(?=[>\s/])[^>]*>/gi;

export function findNaizoDbSpan(html: string): NaizoDbSpan | null {
  NAIZODB_SURGICAL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NAIZODB_SURGICAL_RE.exec(html)) !== null) {
    if (match[1] !== undefined && match[2] !== undefined && match[3] !== undefined) {
      return {
        index: match.index,
        fullLength: match[0].length,
        openTag: match[1],
        body: match[2],
        closeTag: match[3],
      };
    }
  }
  return null;
}

export function outsideBlock(html: string): string {
  const span = findNaizoDbSpan(html);
  if (!span) {
    throw new Error('Missing <script id="naizodb"> block in HTML');
  }
  return `${html.slice(0, span.index)}${span.openTag}${span.closeTag}${html.slice(span.index + span.fullLength)}`;
}

export function parseDbFromHtml(html: string): NaizoDatabase {
  const span = findNaizoDbSpan(html);
  if (!span) {
    throw new Error('Missing <script id="naizodb"> block in HTML');
  }
  return JSON.parse(span.body) as NaizoDatabase;
}

export function replaceDbInHtml(html: string, formattedJson: string): string {
  const span = findNaizoDbSpan(html);
  if (!span) {
    throw new Error('Missing <script id="naizodb"> block in HTML');
  }
  const escaped = formattedJson.replace(/</g, '\\u003c');
  return `${html.slice(0, span.index)}${span.openTag}\n${escaped}\n${span.closeTag}${html.slice(span.index + span.fullLength)}`;
}

export function reverseSortJsonKeys(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map((item) => reverseSortJsonKeys(item));
  }
  if (val !== null && typeof val === 'object') {
    const rec = val as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(rec).sort().reverse()) {
      out[key] = reverseSortJsonKeys(rec[key]);
    }
    return out;
  }
  return val;
}

export function buildBomCrlfHtmlBytes(): Buffer {
  const lines = [
    '<!doctype html>',
    '<!-- Comment trap: <script id="naizodb" type="application/json">{"fields":{"comment_trap":true}}</script> -->',
    '<html lang="en" naizo-id="bom-crlf-fixture">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <title>BOM &amp; CRLF Round-Trip</title>',
    '    <script id="naizodb" type="application/json">',
    '      {',
    '        "_meta": {},',
    '        "fields": {',
    '          "snippet": "initial",',
    '          "notes": "line1"',
    '        },',
    '        "lists": {},',
    '        "custom": {}',
    '      }',
    '    </script>',
    '    <script src="/dist/naizo.js" defer></script>',
    '  </head>',
    '  <body>',
    '    <label>Snippet <input id="snippet-input" type="text" naizo="snippet" value="initial" /></label>',
    '    <label>Notes <textarea id="notes-input" naizo="notes"></textarea></label>',
    '    <div id="after-db-sentinel">Structure Intact</div>',
    '  </body>',
    '</html>',
    '',
  ];
  const crlfBody = lines.join('\r\n');
  return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(crlfBody, 'utf8')]);
}

export function buildLargeListHtml(rowCount = 500): string {
  const rows = Array.from({ length: rowCount }, (_, i) => ({
    id: `row-${i + 1}`,
    title: `Task item #${i + 1}`,
    done: i % 5 === 0,
    estimate: (i % 8) + 1,
  }));
  const db: NaizoDatabase = {
    _meta: {},
    fields: { doc_title: 'Large 500-Row Benchmark' },
    lists: { tasks: rows },
    custom: {},
  };
  const json = JSON.stringify(db, null, 2).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" naizo-id="large-500-benchmark">
  <head>
    <meta charset="UTF-8" />
    <title>Large 500-Row Benchmark</title>
    <script id="naizodb" type="application/json">
${json}
    </script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <h1 contenteditable="true" naizo="doc_title">Large 500-Row Benchmark</h1>
    <ul id="large-list" naizo-list="tasks">
      <template naizo-template>
        <li naizo-item>
          <label><input type="checkbox" naizo="done" /></label>
          <label><input type="text" naizo="title" value="" /></label>
        </li>
      </template>
    </ul>
  </body>
</html>
`;
}

export function buildStartupInvalidJsonHtml(): string {
  return `<!doctype html>
<html lang="en" naizo-id="startup-invalid-json-fixture">
  <head>
    <meta charset="UTF-8" />
    <title>Startup Invalid JSON</title>
    <script id="naizodb" type="application/json">
      { "fields": { "title": "Truncated JSON"
    </script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <label>Title <input id="repair-title" type="text" naizo="title" value="Default Title" /></label>
  </body>
</html>
`;
}

export function buildIdlessChecklistHtml(scopeId = 'idless-checklist-fixture'): string {
  const db: NaizoDatabase = {
    _meta: {},
    fields: { owner: 'Mina', notes: 'Initial notes' },
    lists: {
      steps: [
        { done: false, label: 'Verify schema' },
        { done: false, label: 'Run unit suite' },
        { done: false, label: 'Tag release' },
      ],
    },
    custom: {},
  };
  const json = JSON.stringify(db, null, 2).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" naizo-id="${scopeId}">
  <head>
    <meta charset="UTF-8" />
    <title>ID-less Checklist</title>
    <script id="naizodb" type="application/json">
${json}
    </script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <label>Owner <input id="owner-input" type="text" naizo="owner" value="Mina" /></label>
    <label>Notes <input id="notes-input" type="text" naizo="notes" value="Initial notes" /></label>
    <ul id="steps-list" naizo-list="steps">
      <template naizo-template>
        <li naizo-item>
          <label><input type="checkbox" naizo="done" /></label>
          <label><input type="text" naizo="label" value="" /></label>
        </li>
      </template>
    </ul>
  </body>
</html>
`;
}

export function buildSyncStudioHtml(scopeId = 'sync-studio-fixture'): string {
  const db: NaizoDatabase = {
    _meta: { id: scopeId },
    fields: {
      project_name: 'Apollo Launch',
      owner: 'Kenji',
      budget: 1200,
      approved: false,
      notes: 'Initial notes',
    },
    lists: {
      tasks: [
        { id: 'task-1', title: 'Draft architecture', done: false, estimate: 3 },
        { id: 'task-2', title: 'Wire OPFS sync', done: false, estimate: 5 },
        { id: 'task-3', title: 'Ship release', done: true, estimate: 2 },
      ],
    },
    custom: {
      stage: 'alpha',
    },
  };
  const json = JSON.stringify(db, null, 2).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" naizo-id="${scopeId}">
  <head>
    <meta charset="UTF-8" />
    <title>Sync Studio Fixture</title>
    <script id="naizodb" type="application/json">
${json}
    </script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <label>Project <input id="project-input" type="text" naizo="project_name" value="" /></label>
    <label>Owner <input id="owner-input" type="text" naizo="owner" value="" /></label>
    <label>Budget <input id="budget-input" type="number" naizo="budget" value="0" /></label>
    <label><input id="approved-input" type="checkbox" naizo="approved" /> Approved</label>
    <label>Notes <textarea id="notes-input" naizo="notes"></textarea></label>
    <ul id="tasks-list" naizo-list="tasks">
      <template naizo-template>
        <li naizo-item>
          <label><input type="checkbox" naizo="done" /></label>
          <label><input type="text" naizo="title" value="" /></label>
        </li>
      </template>
    </ul>
  </body>
</html>
`;
}

import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { events, watches } from './sample-data.mjs';

const database = new DatabaseSync(':memory:');
for (const name of ['0001_filings_watch.sql', '0002_watch_email.sql']) {
  database.exec(await readFile(new URL('../../worker/migrations/' + name, import.meta.url), 'utf8'));
}

function prepare(sql, values = []) {
  const statement = database.prepare(sql);
  return {
    bind: (...params) => prepare(sql, params),
    all: async () => ({ results: statement.all(...values) }),
    first: async () => statement.get(...values) ?? null,
    run: async () => ({ meta: statement.run(...values) }),
  };
}

const app = {
  APP_ID: 'app-filings-watch',
  identity: { userId: 'local-demo-user', orgId: 'local-demo', appId: 'app-filings-watch' },
  DB: { prepare },
};
let worker;
const demoOrigin = 'http://127.0.0.1';
const server = await createServer({
  server: { host: '127.0.0.1', allowedHosts: [], cors: false },
  plugins: [{
    name: 'filings-watch-local-demo',
    configureServer(vite) {
      const prefix = vite.config.base + 'api/';
      vite.middlewares.use(async (incoming, outgoing, next) => {
        const url = new URL(incoming.url ?? '/', demoOrigin);
        if (!url.pathname.startsWith(prefix)) return next();
        const host = incoming.headers.host ?? '';
        if (!/^127\.0\.0\.1:\d+$/.test(host) ||
            (incoming.headers.origin && incoming.headers.origin !== 'http://' + host)) {
          outgoing.writeHead(403).end();
          return;
        }
        try {
          const method = incoming.method ?? 'GET';
          const path = 'api/' + url.pathname.slice(prefix.length) + url.search;
          const request = new Request(demoOrigin + '/' + path, {
            method,
            headers: incoming.headers,
            ...(!['GET', 'HEAD'].includes(method) ? { body: incoming, duplex: 'half' } : {}),
          });
          const response = await worker.fetch(request, app);
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          next(error);
        }
      });
    },
  }],
});

const workerPath = (name) => fileURLToPath(new URL('../../worker/' + name, import.meta.url));
worker = await server.ssrLoadModule(workerPath('app_backend.ts'));
const { parseDeliveredUpdate } = await server.ssrLoadModule(workerPath('serff.ts'));
const catalog = events.map((event) => {
  const update = parseDeliveredUpdate(event);
  return {
    id: update.id,
    sourceReference: update.trackingNumber,
    state: update.state,
    companyName: update.company,
    productName: update.product,
    typeOfInsurance: update.line,
    filingType: update.filingType,
    sourceStatus: update.status,
    submissionDate: update.submittedOn,
    rateImpact: update.requestedRate === null ? null : {
      overallRateImpactPercent: update.requestedRate,
      overallIndicatedChangePercent: update.indicatedRate,
    },
  };
});
app.effective = { api: {
  async listFilings({ state, companyNameContains, limit, cursor }) {
    const offset = cursor ? Number(cursor) : 0;
    const filtered = catalog.filter((filing) =>
      (!state || filing.state === state) &&
      (!companyNameContains || filing.companyName.toLowerCase().includes(companyNameContains.toLowerCase())),
    );
    return {
      filings: filtered.slice(offset, offset + limit),
      nextCursor: offset + limit < filtered.length ? String(offset + limit) : null,
    };
  },
  async listUsers() { return { data: [] }; },
  email: { async send() { throw new Error('Email delivery is disabled in the local demo.'); } },
} };

for (const [path, rows] of [['watches', watches], ['updates', events]]) {
  for (const row of rows) {
    const response = await worker.fetch(new Request(demoOrigin + '/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(row),
    }), app);
    if (!response.ok) throw new Error('Could not load sample ' + path + ' (' + response.status + ')');
  }
}

await server.listen();
console.log('Synthetic filings and watches loaded in memory. Stop the server to remove them.');
server.printUrls();

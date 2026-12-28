// Load test with autocannon: node loadtest/run.mjs [baseUrl] [connections] [duration]
// Registers/logs in a verified test user is NOT automated (email verification); pass a valid JWT via TOKEN.
import autocannon from 'autocannon';

const base = process.argv[2] ?? 'http://localhost:3000/api/v1';
const connections = Number(process.argv[3] ?? 50);
const duration = Number(process.argv[4] ?? 20);
const token = process.env.TOKEN;

const targets = [{ name: 'health (public)', path: '/health' }];
if (token) targets.push({ name: 'playlists list (auth)', path: '/playlists', headers: { authorization: `Bearer ${token}` } });

for (const t of targets)
{
    const r = await autocannon({ url: base + t.path, connections, duration, headers: t.headers });
    console.log(`${t.name}: ${connections} conns, ${duration}s -> ${r.requests.average} req/s avg, p99 ${r.latency.p99} ms, 2xx ${r['2xx']}, 429 ${r['429'] ?? 0}, errors ${r.errors}, non2xx ${r.non2xx}`);
}

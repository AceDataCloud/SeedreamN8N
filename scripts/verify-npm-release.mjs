import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const name = '@acedatacloud/n8n-nodes-seedream';
const version = process.env.PACKAGE_VERSION;
assert.match(version, /^\d+\.\d+\.\d+$/);
async function get(url) {
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://registry.npmjs.org');
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, `GET ${url}: HTTP ${response.status}`);
  return response;
}
const index = await (await get(`https://registry.npmjs.org/${encodeURIComponent(name).replace(/^%40/, '@')}`)).json();
const metadata = index.versions?.[version];
assert.ok(metadata, `Version ${version} is not in the npm package index`);
assert.equal(metadata.name, name);
assert.equal(metadata.version, version);
if (process.env.VERSION_SOURCE_SHA) assert.equal(metadata.gitHead, process.env.VERSION_SOURCE_SHA);
assert.ok(metadata.dist.attestations?.url);
const archive = Buffer.from(await (await get(metadata.dist.tarball)).arrayBuffer());
assert.equal(`sha512-${createHash('sha512').update(archive).digest('base64')}`, metadata.dist.integrity);
assert.equal(createHash('sha1').update(archive).digest('hex'), metadata.dist.shasum);
await mkdir('artifacts/published', { recursive: true });
await writeFile('artifacts/published/package.tgz', archive);
const files = execFileSync('tar', ['-tzf', 'artifacts/published/package.tgz'], { encoding: 'utf8' }).trim().split('\n');
assert.ok(files.every(path => path.startsWith('package/') && !path.split('/').includes('..')));
const read = path => execFileSync('tar', ['-xOf', 'artifacts/published/package.tgz', `package/${path}`], { encoding: 'utf8' });
const manifest = JSON.parse(read('package.json'));
assert.equal(manifest.name, name);
assert.equal(manifest.version, version);
assert.deepEqual(Object.keys(manifest.dependencies || {}), []);
for (const path of [...manifest.n8n.nodes, ...manifest.n8n.credentials]) assert.ok(files.includes(`package/${path}`));
const readme = read('README.md');
for (const text of ['Create API Key', 'Manage Keys', 'Allowed APIs']) assert.ok(readme.includes(text), `Missing ${text}`);
assert.ok(!readme.includes('Initialize General Application'));
await writeFile('artifacts/published/receipt.json', JSON.stringify({ name, version, gitHead: metadata.gitHead,
  sha256: createHash('sha256').update(archive).digest('hex'), integrity: metadata.dist.integrity,
  provenanceUrl: metadata.dist.attestations.url, latest: index['dist-tags'].latest }, null, 2) + '\n');
console.log(`PASS: ${name}@${version} published bytes, onboarding and provenance pointer`);

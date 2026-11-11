// Explicit public-artifact upload. Never upload the game project or signing folder.
import {loadEnv} from 'vite';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {oauthEnvironment} from '../config/cloudflare-auth.js';
import {pocketPuzzleObject} from '../worker/pocketpuzzle.js';

const file = process.argv[2];
if (!file || !file.endsWith('PocketPuzzle-release.apk')) throw Error('Supply the verified PocketPuzzle-release.apk');
const manifest = JSON.parse(readFileSync('public/games/pocketpuzzle/release.json', 'utf8'));
const checksum = createHash('sha256').update(readFileSync(file)).digest('hex');
if (checksum !== manifest.apk_sha256) throw Error('APK does not match the public release manifest');
const config = loadEnv('production', process.cwd(), '');
const oauth = config.CLOUDFLARE_AUTH_MODE === 'oauth';
const env = {...(oauth ? oauthEnvironment(process.env) : process.env), WRANGLER_SEND_METRICS: 'false'};
for (const name of ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'])
  if (config[name] && !(oauth && name === 'CLOUDFLARE_API_TOKEN')) env[name] = config[name];
const result = spawnSync(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'),
  'r2', 'object', 'put', `boombatsa-media/${pocketPuzzleObject}`, '--remote', '--file', resolve(file),
  '--content-type', 'application/vnd.android.package-archive',
  ...(oauth ? ['--env-file', resolve('.env.example')] : [])], {env, stdio: 'inherit'});
process.exitCode = result.status ?? 1;

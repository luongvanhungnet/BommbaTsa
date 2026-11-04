import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {oauthEnvironment} from '../config/cloudflare-auth.js';

const result=spawnSync(process.execPath,[resolve('node_modules/wrangler/bin/wrangler.js'),'login','--env-file',resolve('.env.example'),...(process.argv.includes('--help')?['--help']:[])],{env:oauthEnvironment(process.env),stdio:'inherit'});
if(result.error)console.error('Could not start Wrangler. Run npm install and retry.');
process.exitCode=result.status??1;

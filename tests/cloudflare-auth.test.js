import {test} from 'node:test';
import assert from 'node:assert/strict';
import {oauthEnvironment} from '../config/cloudflare-auth.js';
test('OAuth child process removes modern and legacy API credentials without changing the parent',()=>{
 const original={PATH:'system-path',APPDATA:'profile-path',CLOUDFLARE_API_TOKEN:'token',CF_API_TOKEN:'legacy',CLOUDFLARE_API_KEY:'key',CF_API_KEY:'legacy-key',CLOUDFLARE_EMAIL:'email',CF_EMAIL:'legacy-email',cloudflare_api_token:'case-variant',CLOUDFLARE_ACCOUNT_ID:'account'};
 const child=oauthEnvironment(original);
 assert.deepEqual(child,{PATH:'system-path',APPDATA:'profile-path',CLOUDFLARE_ACCOUNT_ID:'account'});
 assert.equal(original.CLOUDFLARE_API_TOKEN,'token');
});

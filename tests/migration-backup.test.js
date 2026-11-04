import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hasCompletedBackup} from '../scripts/migration-backup.mjs';

test('migration stops when export is canceled even if Wrangler returns exit code zero',()=>{
 const directory=mkdtempSync(join(tmpdir(),'boom-backup-'));
 const backup=join(directory,'backup.sql');
 try{
  assert.equal(hasCompletedBackup(0,backup),false);
  writeFileSync(backup,'');assert.equal(hasCompletedBackup(0,backup),false);
  writeFileSync(backup,'CREATE TABLE example (id TEXT);');
  assert.equal(hasCompletedBackup(1,backup),false);
  assert.equal(hasCompletedBackup(null,backup),false);
  assert.equal(hasCompletedBackup(0,backup),true);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

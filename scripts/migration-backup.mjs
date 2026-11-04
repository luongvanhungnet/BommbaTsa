import {statSync} from 'node:fs';

export function hasCompletedBackup(exitStatus, backupPath) {
  if(exitStatus!==0)return false;
  try {const file=statSync(backupPath);return file.isFile()&&file.size>0;}
  catch {return false;}
}

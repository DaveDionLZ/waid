import { cpSync, mkdirSync } from 'node:fs';

// Package public files only. Server code and the local schedule stay private.
mkdirSync('dist', {recursive:true});
for (const path of ['index.html','css','images','js','fonts','icon.svg','robots.txt','sitemap.xml','_headers']) {
  cpSync(path, 'dist/'+path, {recursive:true});
}

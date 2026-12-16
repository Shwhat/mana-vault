import test from 'node:test';
import assert from 'node:assert/strict';
import { manifests, parts, bump, compare, validate, prepare, gate, notesFor } from './release-plan.mjs';
function fixture(){
  const packages=Object.fromEntries(manifests.map(p=>[p,{name:p||'root',version:'0.64.0'}]));
  packages['apps/server'].dependencies={'packages/playmat-protocol':'0.64.0',external:'^1.2.3'};
  return {packages,lock:{version:'0.64.0',packages:{...structuredClone(packages),'node_modules/external':{version:'1.2.3',integrity:'unchanged'}}},notes:'# Release notes\n\n## Unreleased\n\n- New change\n\n## 0.64.0 (2026-12-14): Earlier\n\n- Previous change\n'};
}
test('version and Android bounds',()=>{
  assert.equal(bump('0.64.0','patch'),'0.64.1');
  assert.equal(bump('0.64.0','minor'),'0.65.0');
  assert.equal(bump('0.64.0','major'),'1.0.0');
  assert.equal(compare('0.65.0','0.64.9'),1);
  assert.throws(()=>parts('0.100.0'));
  assert.throws(()=>parts('v0.64.0'));
});
test('preparation is pure and preserves prior notes and external deps',()=>{
  const s=fixture(), n=prepare(s,'minor','2026-12-15','New functionality');
  assert.equal(validate(s),'0.64.0');
  assert.equal(validate(n),'0.65.0');
  assert.equal(n.packages['apps/server'].dependencies['packages/playmat-protocol'],'0.65.0');
  assert.deepEqual(n.lock.packages['node_modules/external'],s.lock.packages['node_modules/external']);
  assert.match(n.notes,/## 0.64.0/);
  assert.match(notesFor(n.notes,'0.65.0'),/New change/);
  assert.doesNotMatch(notesFor(n.notes,'0.65.0'),/Previous change/);
});
test('reject version drift or missing notes',()=>{
  const s=fixture();s.lock.packages['apps/web'].version='0.63.0';
  assert.throws(()=>validate(s)); assert.throws(()=>notesFor(s.notes,'0.65.0'));
});
test('dry run does not require opt-in; publication needs exact authorization and source',()=>{
  const sha='a'.repeat(40), cfg={channel:'stable',dry:'true',sha,current:sha,version:'0.64.0',expected:'0.64.0',confirm:'',enabled:''};
  assert.equal(gate(cfg),false);
  assert.throws(()=>gate({...cfg,dry:'false'}));
  assert.throws(()=>gate({...cfg,dry:'false',enabled:'true'}));
  assert.equal(gate({...cfg,dry:'false',enabled:'true',confirm:'publish stable 0.64.0 '+sha}),true);
  assert.throws(()=>gate({...cfg,current:'b'.repeat(40)}));
  assert.throws(()=>gate({...cfg,expected:'0.65.0'}));
  assert.throws(()=>gate({...cfg,channel:'unexpected'}));
});

import { readFileSync } from 'node:fs';
test('legacy triggers cannot publish and manual dry-run is default',()=>{
  const read=name=>readFileSync(new URL('../.github/workflows/'+name,import.meta.url),'utf8');
  const ci=read('publish-container.yml'), android=read('android.yml'), release=read('release.yml');
  assert.doesNotMatch(ci,/packages: write|push: true|docker\/login-action/);
  assert.doesNotMatch(android,/contents: write|gh release|ANDROID_KEYSTORE|action-gh-release/);
  assert.match(release,/on:\s*\n  workflow_dispatch:/);
  assert.doesNotMatch(release,/^  (push|pull_request|schedule|release|workflow_call):/m);
  assert.match(release,/dry_run:\s*\n\s*type: boolean\s*\n\s*default: true/);
  assert.match(release,/publish:\s*\n\s*if: inputs\.dry_run == false/);
});

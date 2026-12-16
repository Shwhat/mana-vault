import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const manifests = ['', 'apps/android', 'apps/server', 'apps/web', 'packages/play-core', 'packages/playmat-protocol'];
const changelog = 'apps/web/src/about/27-release-notes.md';
const deps = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

export function parts(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw Error('Expected numeric major.minor.patch');
  const p = version.split('.').map(Number);
  if (!p.every(Number.isSafeInteger) || p[1] > 99 || p[2] > 99 || p[0]*10000+p[1]*100+p[2] > 2100000000) throw Error('Version exceeds Android versionCode bounds');
  return p;
}
export function bump(version, kind) {
  const p = parts(version), i = ['major','minor','patch'].indexOf(kind);
  if (i < 0) throw Error('Expected major, minor or patch');
  p[i]++;
  for (let j=i+1;j<3;j++) p[j]=0;
  const next = p.join('.'); parts(next); return next;
}
export function compare(a,b) {
  const x=parts(a), y=parts(b);
  for(let i=0;i<3;i++) if(x[i]!==y[i]) return Math.sign(x[i]-y[i]);
  return 0;
}
export function notesFor(notes, version) {
  parts(version);
  const lines=notes.split(/\r?\n/);
  const start=lines.findIndex(x=>x.startsWith('## '+version+' '));
  if(start<0) throw Error('Missing release notes heading for '+version);
  let end=lines.findIndex((x,i)=>i>start&&x.startsWith('## '));
  if(end<0)end=lines.length;
  const body=lines.slice(start,end).join('\n').trim();
  if(!body.split('\n').some(x=>x.startsWith('- '))) throw Error('Release notes need actual change bullets');
  return body+'\n';
}
export function load(root) {
  const json = p=>JSON.parse(readFileSync(join(root,p),'utf8'));
  return { packages: Object.fromEntries(manifests.map(p=>[p,json(join(p,'package.json'))])),
    lock:json('package-lock.json'), notes:readFileSync(join(root,changelog),'utf8') };
}
export function validate(state) {
  const version=state.packages[''].version; parts(version);
  const names=new Set(Object.values(state.packages).map(x=>x.name));
  if(state.lock.version!==version)throw Error('Root lockfile version mismatch');
  for(const path of manifests){
    const pkg=state.packages[path], lock=state.lock.packages[path];
    if(!pkg||!lock||pkg.version!==version||lock.version!==version)throw Error('Version mismatch: '+path);
    for(const kind of deps)for(const [name,value] of Object.entries(pkg[kind]||{})){
      if(names.has(name)&&(value!==version||lock[kind]?.[name]!==version))throw Error('Internal dependency mismatch: '+name);
    }
  }
  notesFor(state.notes,version); return version;
}
export function prepare(state, kind, date, title) {
  const current=validate(state), version=bump(current,kind);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!title.trim()||/[\r\n]/.test(title))throw Error('Supply date and single-line title');
  const next=structuredClone(state);
  const names=new Set(Object.values(next.packages).map(x=>x.name));
  for(const path of manifests){
    for(const obj of [next.packages[path],next.lock.packages[path]]){
      obj.version=version;
      for(const kind of deps)for(const name of Object.keys(obj[kind]||{}))
        if(names.has(name))obj[kind][name]=version;
    }
  }
  next.lock.version=version;
  // Preserve all historical sections; promote only the explicit Unreleased bullets.
  const m=next.notes.match(/^## Unreleased[ \t]*\r?\n([\s\S]*?)(?=^## )/m);
  if(!m||!m[1].split('\n').some(x=>x.startsWith('- ')))throw Error('Add reviewed Unreleased bullets before preparing a version');
  next.notes=next.notes.replace(m[0], '## Unreleased\n\n## '+version+' ('+date+'): '+title+'\n'+m[1]);
  validate(next); return next;
}
export function gate({channel,dry,sha,current,version,expected,confirm,enabled}) {
  if(!['preview','stable'].includes(channel)||!['true','false'].includes(dry))throw Error('Invalid channel/dry run');
  if(!/^[0-9a-f]{40}$/.test(sha)||sha!==current)throw Error('Select the exact current main commit');
  parts(version);
  if(expected!==version)throw Error('Requested version does not match source');
  if(dry==='false'&&(enabled!=='true'||confirm!=='publish '+channel+' '+version+' '+sha))
    throw Error('Publication requires repository opt-in and exact confirmation');
  return dry==='false';
}
function main(){
  const [cmd,...args]=process.argv.slice(2), root=process.cwd(), state=load(root);
  if(cmd==='check'){console.log(validate(state));return;}
  if(cmd==='notes'){const v=validate(state);process.stdout.write(notesFor(state.notes,v));return;}
  if(cmd==='compare'){console.log(compare(args[0],args[1]));return;}
  if(cmd==='gate'){
    const e=process.env;
    console.log(gate({channel:e.CHANNEL,dry:e.DRY_RUN,sha:e.SOURCE_SHA,current:e.CURRENT_SHA,version:validate(state),expected:e.EXPECTED_VERSION,confirm:e.CONFIRM,enabled:e.ENABLED}));return;
  }
  if(cmd!=='prepare'||args.length<3||args.length>4||args[3]&&args[3]!=='--write')throw Error('Usage: check | notes | compare A B | gate | prepare patch|minor|major YYYY-MM-DD "title" [--write]');
  const next=prepare(state,args[0],args[1],args[2]);
  console.log(JSON.stringify({from:state.packages[''].version,to:next.packages[''].version,write:args[3]==='--write',files:[...manifests.map(p=>join(p,'package.json')),'package-lock.json',changelog]},null,2));
  if(args[3]==='--write'){
    for(const path of manifests)writeFileSync(join(root,path,'package.json'),JSON.stringify(next.packages[path],null,2)+'\n');
    writeFileSync(join(root,'package-lock.json'),JSON.stringify(next.lock,null,2)+'\n');
    writeFileSync(join(root,changelog),next.notes);
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{main();}catch(e){console.error(e.message);process.exitCode=1;}
}

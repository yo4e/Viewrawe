// These checks run without Git history, a browser or a network connection.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {views as original} from '../src/navigation.js';
import {views,entryView} from '../03/views.js';
import {reversed,wheelSign} from '../03/guide.js';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const home=read('index.html'),source=read('03/index.html');
const release=JSON.parse(home.match(/id="edition">([^<]+)</)[1]).imports;

test('All entries use one player and keep the original HTML at 01/',()=>{
  assert.match(home,/<base href="\.\/">/);
  assert.equal(home.replace('<base href="./">','<base href="../">'),source);
  assert.equal(read('03-preview/index.html'),source);
  const archived=read('01/index.html');
  assert.match(archived,/<base href="\.\.\/">/);
  // index.html at b27630b, before changing the root route
  assert.equal(hash(archived.replace('<base href="../">\n','')),
    '3ca22d92f8379a97c9ce36e183399e724a15879d6f5f5752204a7abb47f6778d');
});

test('All original bookmarks reach their subjects in 03',()=>{
  for(const name of Object.keys(original))assert.ok(Object.hasOwn(views,entryView(name)),name);
  assert.equal(entryView('sofa'),'reading');
  assert.equal(entryView('wool'),'loops');
  for(const name of Object.keys(views))assert.equal(entryView(name),name);
  for(const name of ['','missing','__proto__','constructor'])assert.equal(entryView(name),null);
});

test('Versioned modules, styles and lazy guide pictures resolve to current bytes',()=>{
  const verify=(name,value,base=root)=>{
    const url=new URL(name,base);
    const version=hash(readFileSync(url)).slice(0,14);
    assert.equal(value,name+'?v='+version,name);
  };
  for(const path of ['main.js','guide.js','views.js','navigation.js'])assert.ok(release['./03/'+path]);
  for(const [key,val] of Object.entries(release))verify(key,val);
  const css=[...home.matchAll(/href="((\.\/03\/[^"?]+\.css)\?v=\w+)"/g)];
  assert.ok(css.length>=3);
  for(const [,value,name] of css)verify(name,value);
  const guide=new URL('03/guide.css',root);
  const thumbs=[...read('03/guide.css').matchAll(/url\('(([^'?]+\.webp)\?v=\w+)'\)/g)];
  assert.equal(thumbs.length,3);
  for(const [,value,name] of thumbs)verify(name,value,guide);
});

test('Guide controls, help and links target real elements and public files',()=>{
  const ids=[...home.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,names] of home.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g))
    for(const name of names.split(/\s+/))assert.ok(ids.includes(name),name);
  const menu=home.split('<dialog id="help"')[1].split('</dialog>')[0];
  const links=[...menu.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  const repo='https://github.com/yo4e/Viewrawe';
  for(const href of ['./01/','./02/','./03/compare.html',repo])assert.ok(links.includes(href),href);
  for(const href of links){
    if(href===repo)continue;
    const path=href.replace(repo+'/blob/main/','');
    const url=new URL(path,root);
    assert.ok(url.href.startsWith(root.href)&&existsSync(url),href);
    if(statSync(url).isDirectory())assert.ok(existsSync(new URL('index.html',url)));
  }
});

test('Wheel directions preserve explicit 03 choices, including per-axis overrides',()=>{
  assert.equal(wheelSign(reversed('02')),-1);
  for(const v of ['01',null,undefined,'','unexpected'])assert.equal(wheelSign(reversed(v)),1);
});

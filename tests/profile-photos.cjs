const ts=require('typescript'),fs=require('node:fs'),assert=require('node:assert/strict');
const compiled=ts.transpileModule(fs.readFileSync('src/app/portal/demo/photos.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};new Function('exports','module',compiled)(m.exports,m);
const {profilePhoto,prepareProfilePhoto}=m.exports;
for(const [kind,person,suffix] of [
 ['students',{gender:'FEMALE'},'pupil-girl'],['students',{gender:'MALE'},'pupil-boy'],
 ['guardians',{relationship:'Mother'},'adult-woman'],['guardians',{relationship:'Father'},'adult-man'],
 ['staff',{gender:'FEMALE'},'adult-woman'],['staff',{gender:'MALE'},'adult-man'],
]) {const url=profilePhoto(kind,person);assert.equal(url,`/demo-portraits/${suffix}.jpg`);assert.ok(fs.existsSync('public'+url));}
assert.equal(profilePhoto('students',{gender:'MALE',photoUrl:'data:image/jpeg;base64,ABC'}),'data:image/jpeg;base64,ABC');
let revoked=0;
URL.createObjectURL=()=> 'blob:test';URL.revokeObjectURL=()=>revoked++;
(async()=>{
 await assert.rejects(()=>prepareProfilePhoto({type:'image/svg+xml',size:10}),/JPEG, PNG or WebP/);
 await assert.rejects(()=>prepareProfilePhoto({type:'image/jpeg',size:6*1024*1024}),/5 MB/);
 global.Image=class {naturalWidth=1000;naturalHeight=800;set src(v){queueMicrotask(()=>this.onload());}};
 let crop;
 global.document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(...args){crop=args;}}),toDataURL:()=> 'data:image/jpeg;base64,ABC'})};
 assert.equal(await prepareProfilePhoto({type:'image/png',size:1000}),'data:image/jpeg;base64,ABC');
 assert.equal(crop[1],100);assert.equal(crop[2],0);assert.equal(crop[3],800);assert.equal(crop[7],256);assert.equal(revoked,1);
 global.Image=class {set src(v){queueMicrotask(()=>this.onerror());}};
 await assert.rejects(()=>prepareProfilePhoto({type:'image/jpeg',size:1000}),/could not be read/);assert.equal(revoked,2);
 console.log('Profile photo defaults, upload validation, centre crop and URL cleanup tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

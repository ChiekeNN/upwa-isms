// Run with node tests/reconciliation.cjs; compiles just the pure matcher module.
const ts = require('typescript');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync('src/lib/finance/reconciliation.ts','utf8');
const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};new Function('exports','module',compiled)(m.exports,m);
const {parseStatement,suggestMatches}=m.exports;
const csv='date,reference,description,amount\n2026-11-27,ABC,"School fee, pupil A",150000.00\n2026-11-27,FEE,Bank charge,-50.00';
const lines=parseStatement(csv);assert.equal(lines.length,2);assert.equal(lines[0].description,'School fee, pupil A');assert.equal(lines[1].amount,-50);
for(const bad of ['wrong,columns','date,reference,description,amount\n2026-02-30,A,Fee,10','date,reference,description,amount\n2026-11-27,A,Fee,0','date,reference,description,amount\n2026-11-27,A,Fee,10\n2026-11-28,a,Fee,10','date,reference,description,amount\n"unclosed'])assert.throws(()=>parseStatement(bad));
const p={id:'p',external_reference:'abc',settlement_reference:null,amount:150000,status:'VERIFIED',created_at:'2026-11-27T10:00:00Z'};
assert.equal(suggestMatches(lines[0],[p])[0].exactReference,true);
assert.equal(suggestMatches(lines[0],[{...p,status:'REVERSED'}]).length,0);
assert.equal(suggestMatches(lines[0],[{...p,amount:150001}]).length,0);
assert.equal(suggestMatches(lines[1],[p]).length,0);
assert.equal(suggestMatches(lines[0],[{...p,external_reference:'OTHER'}])[0].exactReference,false);
assert.equal(suggestMatches(lines[0],[{...p,external_reference:'OTHER',created_at:'2026-11-01T00:00:00Z'}]).length,0);
assert.equal(suggestMatches(lines[0],[p,{...p,id:'p2'}]).length,2); // ambiguity is retained for a human, never auto-approved
console.log('Reconciliation parser and matching tests passed.');

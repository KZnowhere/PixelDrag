// Standalone metadata/file integrity smoke tests; no Next.js, Vitest or browser needed.
// Uses the actual repository modules and synthetic test-only metadata, not vehicle approval evidence.
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";
import os from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const load = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../src/game/domain/vehicles/", import.meta.url));
load.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const result = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},reportDiagnostics:true});
  assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);
  module._compile(result.outputText, filename);
};
const {categoryIds,categoryRegistry,isVehicleCategory}=load(path.join(root,'categories.ts'));
const {validateContentPackage,assembleVehicleContent,vehicleAssetRoot}=load(path.join(root,'contentPackage.ts'));
const {createVehicleLifecycleRegistry,vehicleStatuses,releaseGates,releaseReportRoot,canTransition}=load(path.join(root,'lifecycle.ts'));
const {sha256,validateReleaseFiles,repositoryReleaseReader}=load(path.join(root,'releaseFiles.node.ts'));
const category='diesel-truck', day='2026-12-14';
function makePkg(id='fixture-a') {return {schemaVersion:1,identity:{manufacturer:'Test',model:'Fixture',variant:'Stock',modelYear:2026,tags:['test']},chassis:{id,category,visualAssetId:id},priceCredits:1,visual:{assetId:id,manifestPath:vehicleAssetRoot(category,id)+'/manifest.json'},audioProfileId:'test',evidence:[{kind:'fictional',reference:'test',scope:'metadata only'}],compatibleBuilds:[]};}
function fixture(pkg=makePkg()) {
 const id=pkg.chassis.id, snapshot=JSON.stringify(pkg), contentSha256=sha256(snapshot), files=new Map();
 function put(p,data){const b=Buffer.from(JSON.stringify(data));files.set(p,b);return sha256(b);}
 const root=vehicleAssetRoot(category,id), roles=['body','paint-mask','windows','front-wheel','rear-wheel','thumbnail','audio'];
 const assets=roles.map(role=>{const p=root+'/'+role+'.bin';return {role,path:p,sha256:put('public/'+p,'synthetic '+role)};});
 const manifestPath='public/'+pkg.visual.manifestPath, manifest={schemaVersion:1,vehicleId:id,assetId:id,files:assets};
 const reports=releaseGates.map(gate=>{const p=releaseReportRoot(category,id)+gate+'.json';return {gate,path:p,sha256:put(p,{vehicleId:id,gate,result:'passed',reviewedBy:'Test',reviewedOn:day,contentSha256,summary:'synthetic only'})};});
 const approval={reviewedBy:'Test',reviewedOn:day,contentSha256,manifestSha256:put(manifestPath,manifest),reports};
 const record=(states)=>({vehicleId:id,category,history:states.map(status=>({status,date:day,reference:'synthetic'})),...(states.includes('RELEASED')?{approval}:{})});
 const read=p=>{if(!files.has(p))throw Error('Missing file');return files.get(p);};
 return {pkg,snapshot,files,put,assets,manifest,manifestPath,approval,record,read};
}
const sequence=vehicleStatuses, empty={vehicles:[],engines:[],transmissions:[]};
test('11 category IDs and empty category counts',()=>{assert.equal(categoryIds.length,11);assert.equal(categoryRegistry.group([]).length,11);assert.equal(categoryRegistry.list().filter(x=>x.id===category).length,1);});
test('category grouping and invalid ID',()=>{assert.equal(categoryRegistry.group([makePkg().chassis,makePkg('fixture-b').chassis]).find(x=>x.category.id===category).vehicles.length,2);assert.equal(isVehicleCategory('invalid'),false);assert.throws(()=>categoryRegistry.get('invalid'));});
test('valid metadata and two independent same-category packages',()=>{const a=makePkg(),b=makePkg('fixture-b');validateContentPackage(a);assert.equal(assembleVehicleContent(empty,{...empty,vehicles:[a,b]}).listByCategory(category).length,2);});
test('duplicate model and legacy collision',()=>{const a=makePkg();assert.throws(()=>assembleVehicleContent(empty,{...empty,vehicles:[a,a]}),/Duplicate vehicle ID/);assert.throws(()=>assembleVehicleContent({...empty,vehicles:[a.chassis]},{...empty,vehicles:[a]}),/Duplicate vehicle ID/);});
test('duplicate visual asset',()=>{const a=makePkg(),b=makePkg('fixture-b');b.chassis.visualAssetId=a.visual.assetId;b.visual.assetId=a.visual.assetId;assert.throws(()=>assembleVehicleContent(empty,{...empty,vehicles:[a,b]}),/Duplicate vehicle visual asset/);});
test('reject invalid metadata',()=>{const a=makePkg();for(const bad of [{...a,priceCredits:0},{...a,evidence:[]},{...a,visual:{...a.visual,manifestPath:'../manifest.json'}},{...a,identity:{...a.identity,tags:['test','test']}}])assert.throws(()=>validateContentPackage(bad));});
test('immutable package metadata',()=>{const a=makePkg(),r=assembleVehicleContent(empty,{...empty,vehicles:[a]});a.identity.tags.push('new');assert.deepEqual(r.getPackage(a.chassis.id).identity.tags,['test']);assert.ok(Object.isFrozen(r.getPackage(a.chassis.id).chassis));});
test('planned without chassis and empty released catalog',()=>{const f=fixture();assert.deepEqual(createVehicleLifecycleRegistry([f.record(['PLANNED'])],[]).releasedIds(),[]);});
test('lifecycle transitions and terminal retirement',()=>{const f=fixture();for(let i=1;i<=6;i++){const r=createVehicleLifecycleRegistry([f.record(sequence.slice(0,i))],[f.pkg]);assert.deepEqual(r.releasedIds(),i===5?[f.pkg.chassis.id]:[]);}assert.equal(canTransition('RETIRED','RELEASED'),false);});
test('reject skipped stages and legacy promotion',()=>{const f=fixture();assert.throws(()=>createVehicleLifecycleRegistry([f.record(['PLANNED','RELEASED'])],[f.pkg]),/transition/);assert.throws(()=>createVehicleLifecycleRegistry([f.record(['PLANNED'])],[],[f.pkg.chassis.id]),/legacy/);});
test('reject missing package, lifecycle, approval, or report',()=>{const f=fixture(),r=f.record(sequence.slice(0,5));assert.throws(()=>createVehicleLifecycleRegistry([r],[]),/registered package/);assert.throws(()=>createVehicleLifecycleRegistry([],[f.pkg]),/Missing lifecycle/);assert.throws(()=>createVehicleLifecycleRegistry([{...r,approval:undefined}],[f.pkg]),/approval/);assert.throws(()=>createVehicleLifecycleRegistry([{...r,approval:{...f.approval,reports:f.approval.reports.slice(1)}}],[f.pkg]),/Incomplete/);});
test('reject mismatched category and invalid date',()=>{const f=fixture(),r=f.record(['PLANNED']);assert.throws(()=>createVehicleLifecycleRegistry([{...r,category:'coupe'}],[f.pkg]),/mismatch/);assert.throws(()=>createVehicleLifecycleRegistry([{...r,history:[{...r.history[0],date:'2026-02-30'}]}],[f.pkg]),/history/);});
test('release with synthetic asset/report bytes',()=>{const f=fixture();assert.doesNotThrow(()=>validateReleaseFiles(f.pkg,f.approval,f.snapshot,f.read));});
test('reject changed content and missing files',()=>{const f=fixture();assert.throws(()=>validateReleaseFiles(f.pkg,f.approval,f.snapshot+'changed',f.read),/content changed/);f.files.delete('public/'+f.assets[0].path);assert.throws(()=>validateReleaseFiles(f.pkg,f.approval,f.snapshot,f.read),/Missing file/);});
test('reject changed report bytes',()=>{const f=fixture();f.put(f.approval.reports[0].path,{result:'passed'});assert.throws(()=>validateReleaseFiles(f.pkg,f.approval,f.snapshot,f.read),/hash mismatch/);});
test('reject missing asset role and traversal with valid manifest hash',()=>{const f=fixture();let hash=f.put(f.manifestPath,{...f.manifest,files:f.assets.slice(1)});assert.throws(()=>validateReleaseFiles(f.pkg,{...f.approval,manifestSha256:hash},f.snapshot,f.read),/asset roles/);hash=f.put(f.manifestPath,{...f.manifest,files:[...f.assets,{...f.assets[0],path:'../escape.png'}]});assert.throws(()=>validateReleaseFiles(f.pkg,{...f.approval,manifestSha256:hash},f.snapshot,f.read),/asset reference/);});
test('reject failed report with matching hash',()=>{const f=fixture(),r=f.approval.reports[0];const hash=f.put(r.path,{vehicleId:f.pkg.chassis.id,gate:r.gate,result:'failed',reviewedBy:'Test',reviewedOn:day,contentSha256:f.approval.contentSha256,summary:'failed'});assert.throws(()=>validateReleaseFiles(f.pkg,{...f.approval,reports:[{...r,sha256:hash},...f.approval.reports.slice(1)]},f.snapshot,f.read),/Invalid release evidence/);});
test('actual filesystem reader rejects traversal and external symlink',()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'vc08-reader-'));
 try {
  const root=path.join(base,'repo'), outside=path.join(base,'outside');
  fs.mkdirSync(root);fs.mkdirSync(outside);
  fs.writeFileSync(path.join(root,'ok.txt'),'ok');fs.writeFileSync(path.join(outside,'secret.txt'),'synthetic');
  const read=repositoryReleaseReader(root);
  assert.equal(String(read('ok.txt')),'ok');assert.throws(()=>read('../outside/secret.txt'),/Unsafe/);
  fs.symlinkSync(outside,path.join(root,'outside'),process.platform==='win32'?'junction':'dir');
  assert.throws(()=>read('outside/secret.txt'),/not a repository file/);
 } finally {fs.rmSync(base,{recursive:true,force:true});}
});

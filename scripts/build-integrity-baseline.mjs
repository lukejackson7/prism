import {cpSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import ts from 'typescript';
cpSync('tmp/evidence-build','tmp/integrity-baseline',{recursive:true});
const original=new Set(execFileSync('git',['ls-tree','-r','--name-only','b41e475'],{encoding:'utf8'}).trim().split(/\r?\n/));
const changed=execFileSync('git',['diff','--name-only','b41e475','--','server/src','src'],{encoding:'utf8'}).trim().split(/\r?\n/);
for(const file of changed.filter(file=>original.has(file)&&/\.tsx?$/.test(file))){
 const source=execFileSync('git',['show',`b41e475:${file}`],{encoding:'utf8'});
 writeFileSync('tmp/integrity-baseline/'+file.replace(/\.tsx?$/,'.js'),ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText);
}

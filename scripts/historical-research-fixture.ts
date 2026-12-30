import {one,write} from '../server/src/intelligenceStore.js';
// Old lifecycle regression cases deliberately represent operations saved before
// the multi-provider and holistic releases. Current creation is covered by multiProvider.test.
export function historicalResearch(path:string,value:any){
  if(path==='/research'&&value.id){
    const row=one('SELECT value FROM settings WHERE key=?','research.operation.'+value.id);
    if(row){const saved=JSON.parse(row.value);delete saved.measurementPlan;delete saved.holisticResearch;write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+value.id);}
  }
  return value;
}

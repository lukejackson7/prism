type Row=Record<string,any>;
const identity=(value:unknown)=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase():'';
export function independentCompletion(record:Row){
  const implementer=identity(record.implementer),reviewer=identity(record.independentReviewer);
  return !!(implementer&&reviewer&&implementer!==reviewer&&record.implementationEvidence&&record.independentCompletionEvidence&&record.liveAt);
}

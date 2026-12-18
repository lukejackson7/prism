// Shared deterministic configuration contract for the editor and local generator.
export const implementationModules = [
  {id:'technical',label:'Technical accessibility and indexing',category:'Website'},
  {id:'performance',label:'Performance and rendering',category:'Website'},
  {id:'entity',label:'Entity optimization',category:'Website'},
  {id:'structured-data',label:'Structured data',category:'Website'},
  {id:'commercial',label:'Commercial content optimization',category:'Website'},
  {id:'extractability',label:'Content extractability',category:'Website'},
  {id:'findings',label:'Business-specific assessment findings',category:'Research and growth'},
  {id:'competitive',label:'Competitive differentiation',category:'Research and growth'},
  {id:'topical',label:'Topical authority',category:'Research and growth'},
  {id:'external',label:'External authority planning',category:'Research and growth'},
  {id:'experimental',label:'Experimental AEO techniques',category:'Research and growth'},
  {id:'environment',label:'Development environment configuration',category:'Agent tooling'},
  {id:'testing-tools',label:'Automated testing tool configuration',category:'Agent tooling'},
] as const;
export type ImplementationModule = typeof implementationModules[number]['id'];
export type ImplementationConfiguration = {preset:'standard'|'comprehensive'|'custom';modules:ImplementationModule[]};
export function presetConfiguration(preset:ImplementationConfiguration['preset']):ImplementationConfiguration {
  return {preset,modules:implementationModules.filter(m=>preset==='comprehensive'||m.id!=='experimental').map(m=>m.id)};
}
export function normalizeConfiguration(configuration?:ImplementationConfiguration):ImplementationConfiguration {
  if(!configuration)return presetConfiguration('standard');
  if(configuration.preset!=='custom')return presetConfiguration(configuration.preset);
  return {preset:'custom',modules:implementationModules.filter(m=>configuration.modules.includes(m.id)).map(m=>m.id)};
}

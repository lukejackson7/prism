export type RenderValidation={status:'passed'|'failed'|'inconclusive';visibleCharacters:number;mainCharacters:number;exposedMarkup:boolean;errors:string[];blockedResources:number;scope:string;observedAt:string};
export function renderingSuspicious(html:string,text:string){
  return text.length<100||/&lt;\/?(?:html|body|div|main|h1)\b/i.test(html)||
    /(?:opacity\s*:\s*0\b|visibility\s*:\s*hidden|display\s*:\s*none|\bloading\b|<link\b[^>]*stylesheet)/i.test(html);
}
export function renderingVerdict(input:Omit<RenderValidation,'status'|'scope'|'observedAt'>):RenderValidation{
  const failed=input.visibleCharacters<60||input.exposedMarkup||input.mainCharacters<40;
  return {...input,status:failed?(input.blockedResources?'inconclusive':'failed'):'passed',scope:'Isolated browser with pinned same-origin scripts and styles; external resources blocked. This is targeted validation, not a full normal-browser compatibility test.',observedAt:new Date().toISOString()};
}

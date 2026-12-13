export interface Market {id:number;name:string;industry:string;location:string;intent:string;categories:string[];prompts:string[]}
export interface AuditSummary {id:number;prospect_id:number|null;url:string;status:string;score:number|null;finished_at:string|null}
export interface Finding {label:string;status:string;severity:string;detail:string;urls?:string[];recommendation?:string;evidence?:unknown}
export interface AuditDetail extends AuditSummary {limitations:string[];findings:{error?:string;findings?:Finding[];pages?:unknown[]}}

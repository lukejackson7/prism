import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';

export const agentName = 'PrismAuditor';
export const byteLimit = 2 * 1024 * 1024;

export function normalizeWebsite(raw: string): string {
  const input = raw.trim();
  if (!input || /[\s\\]/.test(input)) throw new Error('Invalid website URL');
  const url = new URL(/^[\w+.-]+:\/\//.test(input) ? input : 'https://' + input);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port)
    throw new Error('A public HTTP(S) website on a standard port is required');
  url.hostname = url.hostname.replace(/\.$/, '');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) ? !publicAddress(host) : !host.includes('.') || /(?:^|\.)(?:localhost|local|internal)$/.test(host))
    throw new Error('Private or local website blocked');
  url.hash = '';
  return url.href;
}

export function publicAddress(raw: string) {
  if (!isIP(raw) || raw.includes('%') || raw === '168.63.129.16') return false;
  const address = ipaddr.parse(raw);
  return address.range() === 'unicast' && (address.kind() === 'ipv4' || /^[23]/.test(address.toNormalizedString()));
}

export function scopedUrl(raw: string, base: string, root: string) {
  const url = new URL(normalizeWebsite(new URL(raw, base).href));
  if (url.hostname.replace(/^www\./, '') !== new URL(root).hostname.replace(/^www\./, ''))
    throw new Error('Destination outside audited website');
  return url.href;
}

export interface CrawlResponse { status: number; headers: http.IncomingHttpHeaders; body: string; bytes?: Buffer }
export type Transport = (url: string, timeout: number) => Promise<CrawlResponse>;

export function selectAddress(records: { address: string; family: number }[]) {
  if (!records.length || records.some(r => !publicAddress(r.address))) throw new Error('Non-public DNS resolution blocked');
  return records.find(r => r.family === 4) ?? records[0];
}

export const pinnedRequest: Transport = (raw,timeout)=>requestPinned(raw,timeout,byteLimit);
export const pinnedDocumentRequest: Transport = (raw,timeout)=>requestPinned(raw,timeout,32*1024*1024);
async function requestPinned(raw:string, timeout:number, documentLimit:number):Promise<CrawlResponse> {
  const url = new URL(normalizeWebsite(raw));
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const records = isIP(host) ? [{address: host, family: isIP(host)}] : await Promise.race([
      lookup(host, {all: true}),
      new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('DNS timeout')), {once: true}))
    ]);
    const {address} = selectAddress(records);
    // Dial the checked address directly. Preserve the website's HTTP Host and TLS identity.
    return await new Promise<CrawlResponse>((resolve, reject) => {
      const client = url.protocol === 'https:' ? https : http;
      const req = client.get({
        hostname: address, servername: isIP(host) ? undefined : host, path: url.pathname + url.search,
        agent: false, signal: controller.signal,
        headers: {Host: url.host, 'User-Agent': agentName, 'Accept-Encoding': 'identity'}
      }, res => {
        const status = res.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          resolve({status, headers: res.headers, body: ''});
          res.destroy();
          return;
        }
        if (res.headers['content-encoding'] && res.headers['content-encoding'] !== 'identity') {
          reject(new Error('Unsupported content encoding')); res.destroy(); return;
        }
        let bytes = 0;
        const chunks: Buffer[] = [];
        res.on('error', reject);
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > (/^application\/(?:pdf|octet-stream)\b/i.test(String(res.headers['content-type']))?documentLimit:byteLimit)) res.destroy(new Error('Response exceeds byte limit'));
          else chunks.push(chunk);
        });
        res.on('end', () => {const data=Buffer.concat(chunks);resolve({status, headers: res.headers, body: data.toString('utf8'),bytes:data});});
      });
      req.on('error', reject);
    });
  } finally { clearTimeout(timer); }
};

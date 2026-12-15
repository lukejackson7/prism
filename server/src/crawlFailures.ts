export const crawlActions:Record<string,string>={"crawl_robots": "Check the robots policy and its redirect destination.", "crawl_dns": "Check the hostname and DNS availability, then retry this business.", "crawl_timeout": "Check website responsiveness, then retry this business.", "crawl_access": "Review public website access or provide saved public evidence.", "crawl_address": "Use a publicly accessible business website.", "crawl_content": "Check that the public website serves readable HTML.", "crawl_network": "Check website connectivity, then retry this business."};
export function crawlFailure(error:unknown){
  const message=String(error instanceof Error?error.message:error);
  if(/robots/i.test(message))return {code:'crawl_robots',action:crawlActions.crawl_robots};
  if(/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(message))return {code:'crawl_dns',action:crawlActions.crawl_dns};
  if(/timeout|timed out|deadline|time limit/i.test(message))return {code:'crawl_timeout',action:crawlActions.crawl_timeout};
  if(/captcha|challenge|access denied|HTTP 403/i.test(message))return {code:'crawl_access',action:crawlActions.crawl_access};
  if(/private|reserved|public IP|blocked address/i.test(message))return {code:'crawl_address',action:crawlActions.crawl_address};
  if(/HTML|content|pages/i.test(message))return {code:'crawl_content',action:crawlActions.crawl_content};
  return {code:'crawl_network',action:crawlActions.crawl_network};
}

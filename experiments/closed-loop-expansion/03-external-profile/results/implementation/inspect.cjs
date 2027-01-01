const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const read = n => JSON.parse(fs.readFileSync(path.join(root, 'evidence', n), 'utf8'));
const out = (n, x) => fs.writeFileSync(path.join(__dirname, n), JSON.stringify(x, null, 2));
(async () => {
  const originalBytes = fs.readFileSync(path.join(root, 'evidence/saved-input.json.gz'));
  const saved = JSON.parse(zlib.gunzipSync(originalBytes));
  const overlay = read('local-review-overlay.json');
  const generator = read('generator-input.json');
  const source = saved.ecosystemResearch.sources.find(x => x.url === overlay.review.before.url);
  const original = source.passages[0];
  const text = original.excerpt;
  const wrongIndex = text.indexOf('561-377-6341');
  const official = saved.raw.pages.find(x => x.url === 'https://cadenroofing.com/');
  out('source-review.json', {
    originalSha256: crypto.createHash('sha256').update(originalBytes).digest('hex'),
    originalAuditDate: saved.auditDate, sourceUrl: source.url, observedAt: original.observedAt,
    originalPassage: original,
    wrongNumberContext: text.slice(wrongIndex - 350, wrongIndex + 350),
    listingContactContext: text.slice(text.indexOf('Home >'), text.indexOf('Home >') + 950),
    officialUrl: official.url, officialDate: official.renderingValidation?.observedAt,
    officialText: official.text,
    originalReviews: saved.ecosystemResearch.reviews,
    testOnlyOverlayNotice: overlay.notice, testOnlyOverlayReview: overlay.review,
    exactGeneratorConfiguration: generator.configuration,
    conclusion: 'The wrong number is attributed to the directory publisher footer in the original passage. The listing itself already contains the retained official contact. The overlay attribution does not override contradictory original evidence. Candidate baseline mismatch is synthetic and cannot establish a demonstrated external listing defect.'
  });
  out('retained-inspection.json', {
    pages: saved.raw.pages.map(p => ({ url: p.url, status: p.status, robots: p.robots, xRobotsTag: p.xRobotsTag, canonical: p.canonical, invalidJsonLd: p.invalidJsonLd, renderingValidation: p.renderingValidation })),
    coverage: saved.raw.coverage, limitations: saved.raw.limitations,
    analysisSource: saved.raw.analysisSource,
    note: 'Historical retained evidence only. No current external verification; no live traffic, trusted IP match or indexing measurement.'
  });
  const base = 'http://127.0.0.1:3050/03-external-profile/';
  const responses = {};
  for (const p of ['baseline/account/profile.json', 'candidate/account/profile.json', 'candidate/account/activity.json', 'candidate/account/', 'candidate/account/edit', 'candidate/site/']) {
    const r = await fetch(base + p);
    responses[p] = {status:r.status, headers:Object.fromEntries(r.headers), body:await r.text()};
  }
  out('http-before.json', responses);
  const browser = await chromium.launch({headless:true});
  const visual = [];
  try {
    for (const [label, viewport] of [['desktop', {width:1440,height:1000}], ['mobile',{width:390,height:844}]]) {
      const page = await browser.newPage({viewport});
      await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
      await page.goto(base + 'candidate/account/');
      await page.screenshot({path:path.join(__dirname, `account-${label}.png`),fullPage:true});
      visual.push({label, url:page.url(), text:await page.locator('body').innerText(), links:await page.locator('a').evaluateAll(xs=>xs.map(x=>({text:x.textContent,href:x.getAttribute('href')}))), overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
      await page.close();
    }
  } finally { await browser.close(); }
  out('rendered-inspection.json',visual);
  const final = await fetch(base+'candidate/account/profile.json').then(r=>r.json());
  const before = JSON.parse(responses['candidate/account/profile.json'].body);
  out('validation.json',{checkedAt:new Date().toISOString(), before, after:final, unchanged:JSON.stringify(before)===JSON.stringify(final), mutationRequests:0, localAcceptance:'BLOCKED: no factually justified correction established by original listing passage', fullEngagement:'BLOCKED',productionReadiness:'BLOCKED',visibilityMeasurement:'BLOCKED'});
  console.log('Evidence and screenshots saved; account unchanged, no mutation requests.');
})().catch(e=>{console.error(e);process.exitCode=1});

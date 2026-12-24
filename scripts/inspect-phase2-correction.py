"""Inspect real Chromium PDFs, render every corrected page, and record comparisons."""
import json, re, logging
from pathlib import Path
import pdfplumber
from PIL import Image, ImageDraw
logging.getLogger('pdfminer').setLevel(logging.ERROR)

root = Path('output/pdf/phase2-correction')
images = root / 'inspection'
images.mkdir(exist_ok=True)
comparison = []
before = json.loads((root / 'before/replay.json').read_text())
after = json.loads((root / 'after/replay.json').read_text())
for old, new in zip(before['results'], after['results']):
    assert old['auditId'] == new['auditId']
    audit = str(new['auditId'])
    with pdfplumber.open(root / 'before' / (audit + '.pdf')) as doc:
        old_pages = len(doc.pages)
    thumbnails = []
    with pdfplumber.open(root / 'after' / (audit + '.pdf')) as doc:
        text = '\n'.join(p.extract_text() or '' for p in doc.pages)
        assert not re.search(r'\b[a-f0-9]{64}\b|Future measurement:|Permissions/resources:|experimental_hypothesis|"responseIds"|Counterevidence \(already published\)', text)
        for i, page in enumerate(doc.pages):
            assert len((page.extract_text() or '').strip()) > 100, (audit, i, 'blank page')
            for word in page.extract_words():
                assert word['x0'] >= 30 and word['x1'] <= page.width - 25, (audit, i, 'horizontal overflow', word)
                assert word['top'] >= 15 and word['bottom'] <= page.height - 10, (audit, i, 'vertical overflow', word)
            thumb = page.to_image(resolution=100).original.convert('RGB')
            thumb.save(images / f'{audit}-{i+1}.png')
            thumb.thumbnail((360, 480))
            thumbnails.append(thumb)
        new_pages = len(doc.pages)
    sheet = Image.new('RGB', (380 * min(3, len(thumbnails)), 510 * ((len(thumbnails)+2)//3)), '#bcc4cc')
    draw = ImageDraw.Draw(sheet)
    for i, thumb in enumerate(thumbnails):
        x, y = (i % 3)*380+10, (i//3)*510+25
        sheet.paste(thumb, (x, y))
        draw.text((x, y-18), f'{new["name"]} / page {i+1}', fill='black')
    sheet.save(images / f'{audit}-contact.png')
    comparison.append({'name':new['name'],'auditId':new['auditId'],'pagesBefore':old_pages,'pagesAfter':new_pages,'targetsBefore':old['targeting'],'targetsAfter':new['targeting'],'decisionBefore':old['qualification']['decision'],'decisionAfter':new['qualification']['decision'],'qualifiedBefore':old['qualifiedCompetitive'],'qualifiedAfter':new['qualifiedCompetitive']})
(root / 'comparison.json').write_text(json.dumps(comparison, indent=2))
print(json.dumps(comparison, indent=2))

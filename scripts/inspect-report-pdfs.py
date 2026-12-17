"""Inspect generated fixture PDFs. Requires PyMuPDF; no production dependency."""
import json
from pathlib import Path
import fitz

expected = {
    'one-way-executive': 3, 'one-way-proposal': 2,
    'monthly-matched-example': 3, 'monthly-no-baseline': 2,
    'strong-visibility': 2, 'incomplete-dental': 2,
    'plumbing-proposal': 2, 'zero-recommendations': 3,
}
out = Path('tmp/pdfs')
out.mkdir(parents=True, exist_ok=True)
results = []
for name, count in expected.items():
    doc = fitz.open(Path('output/pdf') / (name + '.pdf'))
    assert len(doc) == count, (name, len(doc), count)
    result = {'report': name, 'pages': len(doc), 'links': 0}
    for index, page in enumerate(doc):
        text = page.get_text()
        assert len(text.strip()) > 200, (name, index + 1, 'sparse or blank page')
        for block in page.get_text('blocks'):
            assert block[0] >= 35 and block[2] <= page.rect.width - 35, (name, index + 1, 'horizontal overflow', block)
            assert block[1] >= 25 and block[3] <= page.rect.height - 15, (name, index + 1, 'vertical overflow', block)
        for annotation in page.get_links():
            assert annotation.get('uri', '').startswith(('https://', 'http://')), annotation
            result['links'] += 1
        page.get_pixmap(matrix=fitz.Matrix(1, 1)).save(out / f'{name}-{index+1}.png')
    if name.startswith('one-way'):
        assert result['links'] > 0
    results.append(result)
Path('output/pdf/pdf-validation.json').write_text(json.dumps(results, indent=2))
print(json.dumps(results, indent=2))

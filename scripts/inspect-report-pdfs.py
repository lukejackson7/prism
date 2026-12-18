"""Inspect generated fixture PDFs. Requires PyMuPDF; no production dependency."""
import json
from pathlib import Path
import pymupdf as fitz

expected = {
    'one-way-executive': 2, 'one-way-proposal': 2,
    'monthly-matched-example': 2, 'monthly-no-baseline': 2,
    'strong-visibility': 2, 'incomplete-dental': 2,
    'plumbing-proposal': 2, 'zero-recommendations': 2,
    'long-names-small-sample': 2, 'unavailable-competitors': 2,
    'informational-only': 2, 'extended-consultant-note': 3,
    'draft-assessment': 2,
    'complete-platforms': 2, 'partial-platforms': 2,
    'zero-platforms': 2, 'unavailable-platforms': 2,
    'review-pending-platforms': 2,
    'limited-findings': 2, 'illustrative-comparative-evidence': 2,
}
out = Path('tmp/pdfs')
out.mkdir(parents=True, exist_ok=True)
results = []
for name, count in expected.items():
    doc = fitz.open(Path('output/pdf') / (name + '.pdf'))
    assert len(doc) == count, (name, len(doc), count)
    assert 'prism' not in json.dumps(doc.metadata).lower(), (name, doc.metadata)
    assert 'AI Search Visibility Assessment' in doc.metadata['title'], (name, doc.metadata)
    result = {'report': name, 'pages': len(doc), 'links': 0}
    for index, page in enumerate(doc):
        text = page.get_text()
        assert 'prism' not in text.lower(), (name, index + 1, 'branding')
        assert 'Executive Summary' not in text and 'Share of sample' not in text
        assert not any(term in text.lower() for term in (
            'classifiable observations', 'confirmed classifications',
            'eligible samples', 'provider coverage', 'highest-frequency',
        )), (name, index + 1, 'research jargon')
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
    if name == 'draft-assessment':
        assert 'DRAFT - Not approved for client delivery' in doc[0].get_text()
    if name not in ('one-way-proposal', 'plumbing-proposal'):
        text = ' '.join(page.get_text() for page in doc)
        assert 'gpt-6-luna' not in text and '$350' not in text and '$750' not in text
    if name == 'illustrative-comparative-evidence':
        assert 'The competitor documents' in doc[1].get_text()
        assert 'Synthetic evidence' not in ' '.join(doc[1].get_text().split())
    if name.endswith('-platforms'):
        text = ' '.join(doc[0].get_text().split())
        assert all(platform in text for platform in ('OpenAI', 'Claude', 'Gemini'))
        if name in ('partial-platforms', 'unavailable-platforms', 'review-pending-platforms'):
            assert 'Measurement is incomplete' in text and 'Unavailable' in text
            assert 'missing results are excluded' in text
        if name in ('unavailable-platforms', 'review-pending-platforms'):
            assert '0%' not in text
        if name == 'zero-platforms':
            assert text.count('0%') >= 4 and '0 of 6 searches' in text
Path('output/pdf/pdf-validation.json').write_text(json.dumps(results, indent=2))
print(json.dumps(results, indent=2))

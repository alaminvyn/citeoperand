"""Render the two-page CiteOperand review packet from verified release screenshots."""
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'output/pdf/CiteOperand.pdf'
FONT_DIR = Path('/System/Library/Fonts/Supplemental')
for family, filename in [('Editorial', 'Georgia.ttf'), ('Body', 'Arial.ttf'), ('BodyBold', 'Arial Bold.ttf')]:
    font = FONT_DIR / filename
    if font.exists():
        pdfmetrics.registerFont(TTFont(family, str(font)))
title_font = 'Editorial' if 'Editorial' in pdfmetrics.getRegisteredFontNames() else 'Times-Roman'
body_font = 'Body' if 'Body' in pdfmetrics.getRegisteredFontNames() else 'Helvetica'
bold_font = 'BodyBold' if 'BodyBold' in pdfmetrics.getRegisteredFontNames() else 'Helvetica-Bold'
ink = HexColor('#172a3b')
muted = HexColor('#526371')
teal = HexColor('#006052')
paper = HexColor('#f7f7f1')
white = HexColor('#fffefa')
line = HexColor('#d8ded9')
app = 'https://citeoperand.vercel.app/'
repo = 'https://github.com/alaminvyn/citeoperand'
chain = 'https://sepolia.basescan.org/block/75654043'
source = 'https://www.find-tender.service.gov.uk/api/1.0/ocdsRecordPackages/ocds-h6vhtk-06469e'

TARGET.parent.mkdir(parents=True, exist_ok=True)
pdf = canvas.Canvas(str(TARGET), pagesize=(612, 792))
pdf.setTitle('CiteOperand — Primus zkTLS review packet')
pdf.setAuthor('CiteOperand')

def text(x, y, value, size=11, color=ink, font=body_font):
    pdf.setFont(font, size)
    pdf.setFillColor(color)
    pdf.drawString(x, y, value)

def paragraph(x, top, width, value, size=10.5, leading=15):
    p = Paragraph(value, ParagraphStyle('body', fontName=body_font, fontSize=size, leading=leading, textColor=muted))
    _, height = p.wrap(width, 800)
    p.drawOn(pdf, x, top-height)
    return height

def link(x, y, value, url):
    text(x, y, value, 10, teal, bold_font)
    width = pdfmetrics.stringWidth(value, bold_font, 10)
    pdf.linkURL(url, (x, y-3, x+width, y+11), relative=0)

def rounded(x, y, width, height, color=white):
    pdf.setFillColor(color)
    pdf.setStrokeColor(line)
    pdf.roundRect(x, y, width, height, 8, fill=1, stroke=1)

def image(filename, x, top, width, max_height):
    content = ImageReader(str(ROOT / filename))
    w, h = content.getSize()
    scale = min(width/w, max_height/h)
    height = h*scale
    pdf.drawImage(content, x, top-height, w*scale, height, mask='auto')
    return height

def background(page):
    pdf.setFillColor(paper)
    pdf.rect(0, 0, 612, 792, fill=1, stroke=0)
    pdf.setStrokeColor(line)
    pdf.line(40, 42, 572, 42)
    text(40, 25, 'CITEOPERAND  /  HISTORICAL EVIDENCE', 8, muted, bold_font)
    text(547, 25, f'0{page} / 02', 8, muted, bold_font)

background(1)
image('public/citeoperand-logo.png', 36, 762, 200, 48)
text(42, 673, 'Every claim, traceable', 42, ink, title_font)
text(42, 630, 'to its source.', 42, ink, title_font)
paragraph(42, 608, 511, 'CiteOperand lets a reviewer reproduce numerical report claims from their original Primus zkTLS evidence. The Manchester tender amendment is the historical case study.', 12, 17)
link(42, 555, 'Open production app', app)
link(178, 555, 'Read the source', repo)
link(281, 555, 'Official case record', source)
rounded(42, 452, 257, 83)
rounded(313, 452, 257, 83)
text(56, 512, '503 hours', 27, ink, title_font)
text(56, 489, 'Signed deadline extension', 11, teal, bold_font)
text(56, 470, '11 Mar 11:00 UTC → 1 Apr 10:00 UTC', 9, muted)
text(327, 512, '£0 change', 27, ink, title_font)
text(327, 489, 'Signed estimate comparison', 11, teal, bold_font)
text(327, 470, '£750,000 original and amended', 9, muted)
text(42, 430, 'PRODUCTION REPORT', 9, teal, bold_font)
image('docs/screenshots/desktop.jpg', 42, 417, 320, 341)
text(375, 400, 'Review checkpoints', 16, ink, title_font)
for top, heading, value in [
    (375, 'Authenticated inputs', 'The signer, release URL and selectors are checked before a field enters the calculation.'),
    (293, 'Reproducible arithmetic', 'Timezone-normalized hours and exact decimal GBP differences come from the original signed values.'),
    (207, 'Portable review', 'Export one bundle for a second browser or the Node verifier. The reviewer recomputes the result from evidence.'),
]:
    text(375, top, heading, 10, teal, bold_font)
    paragraph(375, top-12, 188, value, 10, 14)
pdf.showPage()

background(2)
text(42, 742, 'Reproduce the result', 34, ink, title_font)
paragraph(42, 720, 521, 'The browser and the Node reviewer reconstruct the same report from the original envelopes. Evidence stays local until a reviewer explicitly checks the public proofs on Base Sepolia.', 11, 15)
image('docs/screenshots/mobile.jpg', 42, 669, 200, 514)
x = 260
for top, heading, value in [
    (666, '1. Inspect the evidence', 'Select a claim and trace the signed source fields, original release, and exact calculation.'),
    (590, '2. Recompute a claim', 'Change the asserted extension to 504 hours. The app reports a contradiction even though the proofs still verify.'),
    (514, '3. Reimport the bundle', 'Export the JSON bundle and run the Node verifier or import it in another browser. Both recompute the report from the attached proofs.'),
    (428, 'Base Sepolia check', 'The project-operated contract accepted both historical signatures in read-only eth_call at block 75,654,043. Calculation stays local.'),
    (341, 'Evidence scope', 'The signatures authenticate selected fields as captured on 4 December 2026 UTC. The report describes those releases and their publication order.')
]:
    text(x, top, heading, 16, ink, title_font)
    paragraph(x, top-10, 306, value)
link(x, 259, 'Download the evidence bundle', app+'evidence/citeoperand-manchester-evidence.json')
link(x, 237, 'Inspect the Base Sepolia block', chain)
link(x, 215, 'Read the verifier architecture', repo+'/blob/main/docs/ARCHITECTURE.md')
text(42, 106, 'Evidence attribution', 14, ink, title_font)
paragraph(42, 92, 520, 'UK Find a Tender published the releases. Primus signed the evidence. ClauseLatch preserved the public archive. CiteOperand recomputes report claims from the original signed fields.', 9, 13)
pdf.save()

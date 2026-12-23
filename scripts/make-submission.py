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
chain = 'https://sepolia.basescan.org/block/75659801'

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
paragraph(42, 608, 511, 'Build report claims from authenticated numerical fields. Independently recompute the result, trace dependencies and explain what changed between revisions.', 12, 17)
link(42, 555, 'Open production app', app)
link(178, 555, 'Read the source', repo)
link(281, 555, 'Review the architecture', repo+'/blob/main/docs/ARCHITECTURE.md')
rounded(42, 452, 257, 83)
rounded(313, 452, 257, 83)
text(56, 506, 'Author', 27, ink, title_font)
paragraph(56, 490, 223, 'Attach a compatible proof and build precise claims from signed fields.', 10, 14)
text(327, 506, 'Review', 27, ink, title_font)
paragraph(327, 490, 223, 'Trace exact results, compare revisions and inspect affected downstream claims.', 10, 14)
text(42, 430, 'PRODUCTION REVIEW WORKSPACE', 9, teal, bold_font)
image('docs/screenshots/desktop.jpg', 42, 417, 326, 322)
for top, heading, value in [
    (400, 'Original proof', 'Primus authenticates selected fields. The source inspector shows the capture time and archive attribution.'),
    (319, 'Exact result', 'Typed arithmetic compares the reported value with the signed inputs. Difference in the reported value produces a contradiction.'),
    (228, 'Downstream impact', 'The revised claim no longer supports its dependent. Comparing versions explains the change.'),
]:
    text(382, top, heading, 11, teal, bold_font)
    paragraph(382, top-11, 176, value, 10, 14)
paragraph(42, 94, 528, 'Reviewer mode shows an authored contradiction and its downstream impact. The example uses an accurately attributed historical proof fixture.', 9, 13)
pdf.showPage()

background(2)
text(42, 742, 'Follow the evidence', 34, ink, title_font)
paragraph(42, 720, 521, 'The browser and the Node reviewer reconstruct claims from the original Primus envelopes. Each portable version carries the evidence and claim definitions.', 11, 15)
image('docs/screenshots/mobile.jpg', 42, 672, 190, 504)
x = 235
for top, heading, value in [
    (667, '1. Build and capture', 'Open the Kraken fixture. Add a Signed value claim using the best ask level notional claim and enter 292.7495. Recompute and capture a baseline.'),
    (586, '2. Compare and trace', 'Set the original notional claim’s reported value to 292.75. Recompute and compare versions. The new dependent claim becomes unresolved.'),
    (505, '3. Reimport and review', 'Export the revised bundle, open it in a separate browser and enter Reviewer mode. Recompute from the original envelope, or run the Node reviewer.'),
    (424, 'Base Sepolia check', 'The project-operated SeismicLock verifier accepted all three archived signatures at block 75,659,801 in read-only calls. Formula and graph review stay local.'),
    (343, 'Provenance and scope', 'The two supported profiles are UK Find a Tender UK4 and Kraken XBT/USDT depth. ClauseLatch and RouteWitness archived these test fixtures, respectively.')
]:
    text(x, top, heading, 16, ink, title_font)
    paragraph(x, top-10, 330, value)
link(x, 257, 'Download the Kraken fixture', app+'evidence/citeoperand-kraken-report.json')
link(x, 235, 'Download the Manchester fixture', app+'evidence/citeoperand-manchester-report.json')
link(x, 213, 'Inspect the Base Sepolia block', chain)
text(42, 113, 'Historical evidence limits', 14, ink, title_font)
paragraph(42, 99, 520, 'Manchester reproduces 503 hours and a £0 difference between signed £750,000 estimates. The original field values describe their captured records. A separate authorized flagship source was unavailable.', 9.5, 13)
pdf.save()

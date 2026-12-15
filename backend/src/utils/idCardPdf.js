const PDFDocument = require('pdfkit');

function buildIdCardPdf({
  workspace = 'User',
  studentName = '',
  grade = '',
  batch = '',
  parentPhone = '',
  studentId = '',
  validYear = new Date().getFullYear(),
}) {
  return new Promise((resolve, reject) => {
    // CR80-ish card in points (~85.6mm x 54mm) — use custom size
    const doc = new PDFDocument({
      size: [243, 153],
      margin: 10,
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(4, 4, 235, 145).lineWidth(1).strokeColor('#2549d1').stroke();
    doc.fontSize(8).fillColor('#64748b').text(workspace, 12, 12, { width: 160 });
    doc.fontSize(7).fillColor('#94a3b8').text('STUDENT ID', 12, 24);
    doc.fontSize(14).fillColor('#0f172a').text(studentName || 'Student', 12, 38, { width: 150 });
    doc.fontSize(8).fillColor('#334155');
    doc.text(`Grade: ${grade || '—'}`, 12, 62);
    doc.text(`Batch: ${batch || '—'}`, 12, 74);
    doc.text(`Parent: ${parentPhone || '—'}`, 12, 86);
    doc.text(`Valid: ${validYear}`, 12, 98);
    doc.fontSize(6).fillColor('#94a3b8').text(String(studentId || '').slice(-10), 12, 120);
    doc.fontSize(6).fillColor('#94a3b8').text('User', 12, 132);
    doc.end();
  });
}

module.exports = { buildIdCardPdf };

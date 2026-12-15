/**
 * Build a UPI deep-link (upi://pay) for fee reminders.
 * Amounts are in INR rupees; paise not used.
 */
function sanitizeVpa(vpa) {
  return String(vpa || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function buildUpiPayUrl({ vpa, payeeName, amount, note, transactionRef }) {
  const pa = sanitizeVpa(vpa);
  if (!pa) return '';
  const params = new URLSearchParams();
  params.set('pa', pa);
  params.set('pn', String(payeeName || 'Centre').slice(0, 50));
  params.set('cu', 'INR');
  if (amount != null && Number(amount) > 0) {
    params.set('am', Number(amount).toFixed(2));
  }
  if (note) params.set('tn', String(note).slice(0, 80));
  if (transactionRef) params.set('tr', String(transactionRef).slice(0, 35));
  return `upi://pay?${params.toString()}`;
}

function feeCollectionFromTenant(tenant) {
  const settings = tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {};
  const fee = settings.feeCollection && typeof settings.feeCollection === 'object' ? settings.feeCollection : {};
  return {
    upiId: sanitizeVpa(fee.upiId || fee.upiVpa || ''),
    payeeName: String(fee.payeeName || tenant?.name || 'Centre').trim().slice(0, 50),
    gstin: String(fee.gstin || '').trim(),
    gstRate: Number(fee.gstRate) || 0,
  };
}

module.exports = { sanitizeVpa, buildUpiPayUrl, feeCollectionFromTenant };

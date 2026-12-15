function normalizePhoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 10) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/** Stable family key from shared parent phone (preferred) or parent email. */
function familyKeyFromStudent(student) {
  const phone = normalizePhoneDigits(student?.parentPhone || student?.phone || '');
  if (phone) return `p:${phone}`;
  const email = String(student?.parentEmail || student?.email || '')
    .toLowerCase()
    .trim();
  if (email) return `e:${email}`;
  return `s:${student?.id || student?._id || 'unknown'}`;
}

function familyLabelFromStudent(student) {
  const name = String(student?.parentName || '').trim();
  if (name) return name;
  const phone = String(student?.parentPhone || '').trim();
  if (phone) return phone;
  const email = String(student?.parentEmail || '').trim();
  if (email) return email;
  return student?.name || 'Family';
}

module.exports = { familyKeyFromStudent, familyLabelFromStudent, normalizePhoneDigits };

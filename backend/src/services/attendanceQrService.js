const jwt = require('jsonwebtoken');

function requireJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'change_this_to_a_long_random_secret') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set to a strong value in production');
    }
  }
  return secret || 'dev-only-insecure-secret';
}

function createDayCheckInToken({ tenantId, date }) {
  const day = String(date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  return jwt.sign(
    { typ: 'attendance_checkin', tenantId: String(tenantId), date: day },
    requireJwtSecret(),
    { expiresIn: '18h' }
  );
}

function verifyDayCheckInToken(token) {
  const decoded = jwt.verify(String(token || ''), requireJwtSecret());
  if (decoded?.typ !== 'attendance_checkin' || !decoded.tenantId || !decoded.date) {
    const err = new Error('Invalid check-in token');
    err.statusCode = 401;
    throw err;
  }
  return { tenantId: String(decoded.tenantId), date: String(decoded.date).slice(0, 10) };
}

function createStudentCheckInToken({ tenantId, studentId, date }) {
  const day = String(date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  return jwt.sign(
    {
      typ: 'attendance_student',
      tenantId: String(tenantId),
      studentId: String(studentId),
      date: day,
    },
    requireJwtSecret(),
    { expiresIn: '18h' }
  );
}

function verifyStudentCheckInToken(token) {
  const decoded = jwt.verify(String(token || ''), requireJwtSecret());
  if (
    decoded?.typ !== 'attendance_student' ||
    !decoded.tenantId ||
    !decoded.studentId ||
    !decoded.date
  ) {
    const err = new Error('Invalid student check-in token');
    err.statusCode = 401;
    throw err;
  }
  return {
    tenantId: String(decoded.tenantId),
    studentId: String(decoded.studentId),
    date: String(decoded.date).slice(0, 10),
  };
}

module.exports = {
  createDayCheckInToken,
  verifyDayCheckInToken,
  createStudentCheckInToken,
  verifyStudentCheckInToken,
};

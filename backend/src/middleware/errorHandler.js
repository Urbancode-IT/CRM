function notFound(req, res, next) {
  res.status(404);
  next(new Error(`Route not found: ${req.method} ${req.originalUrl}`));
}

function clientSafeMessage(err, statusCode) {
  const message = err && typeof err.message === 'string' ? err.message.trim() : '';
  if (statusCode === 503) {
    if (/tenant database unavailable|schema initialization|could not initialize tenant/i.test(message)) {
      return /tenant database/i.test(message) ? 'Tenant database unavailable' : message;
    }
    if (!message) return 'Service unavailable';
  } else if (statusCode >= 500) return 'Something went wrong. Please try again.';
  if (!message) return 'Request failed';

  // Hide driver/internal leakage; keep normal validation and auth UX copy
  // (e.g. "Password must be at least 8 characters").
  if (/postgres(ql)?:\/\/\S+:\S+@|password=|jwt_secret|mfaSecret|tokenHash|passwordHash/i.test(message)) {
    return 'Request failed';
  }
  if (/prisma|econnrefused|econnreset|etimedout|\bstack\b|at Object\./i.test(message)) {
    return statusCode === 401 ? 'Not authorized' : 'Request failed';
  }
  return message;
}

/** Database errors caused by the request itself, not by the server. */
function requestError(err) {
  if (err.name === 'PrismaClientValidationError') return [400, 'Some details are missing or invalid'];
  if (err.code === 'P2025') return [404, 'Not found'];
  if (err.code === 'P2002') return [409, 'This already exists'];
  if (['P2000', 'P2003', 'P2020', 'P2023'].includes(err.code)) return [400, 'Some details are invalid'];
  return null;
}

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const known = err.statusCode ? null : requestError(err);
  const statusCode =
    known?.[0] || err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  // A validation error can also be a bug in a query, so it stays in the log.
  if (statusCode >= 500 || known) {
    console.error('[api:error]', {
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      code: err.code,
    });
  }

  const payload = {
    message: known?.[1] || clientSafeMessage(err, statusCode),
  };
  if (Array.isArray(err.errors) && err.errors.length) {
    payload.errors = err.errors.map((e) => ({
      field: e.path || e.param || undefined,
      msg: e.msg || e.message || 'Invalid input',
    }));
  }
  res.status(statusCode).json(payload);
}

module.exports = { notFound, errorHandler };

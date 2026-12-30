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
    return 'Tenant database unavailable';
  }
  if (statusCode >= 500) return 'Something went wrong. Please try again.';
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

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const statusCode =
    err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  if (statusCode >= 500) {
    console.error('[api:error]', {
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      code: err.code,
    });
  }

  const payload = {
    message: clientSafeMessage(err, statusCode),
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

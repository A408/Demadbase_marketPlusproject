export function notFoundHandler(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.originalUrl}` }
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number(error.status) || 500;
  const code = error.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: {
      code,
      message: status >= 500 ? 'An unexpected server error occurred' : error.message,
      ...(error.details ? { details: error.details } : {})
    }
  });
}

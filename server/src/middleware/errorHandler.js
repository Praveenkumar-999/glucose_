export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // PostgreSQL unique violation
  if (err?.code === '23505') {
    const constraint = err?.constraint || '';
    if (constraint.includes('users_email')) {
      return res.status(409).json({
        error: 'An account with this email address already exists.',
      });
    }
    if (constraint.includes('readings_user_date_slot')) {
      return res.status(409).json({
        error: 'A reading for this date and time slot already exists.',
      });
    }
    return res.status(409).json({
      error: 'A duplicate record already exists.',
    });
  }

  // PostgreSQL check / foreign key errors
  if (err?.code === '23514' || err?.code === '22P02') {
    return res.status(400).json({
      error: 'Invalid input provided. Please check your values and try again.',
    });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Sweety API Error]', err);
  }

  return res.status(status).json({
    error: err.message || 'An unexpected server error occurred.',
  });
}

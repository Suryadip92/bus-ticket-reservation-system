import { validationResult } from 'express-validator';
import { unprocessable } from '../utils/errors.js';

export function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((item) => ({
    field: item.path,
    message: item.msg,
  }));

  return next(unprocessable('Please correct the highlighted fields.', details));
}

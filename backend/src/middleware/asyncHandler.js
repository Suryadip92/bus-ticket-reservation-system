/**
 * Express 4 does not automatically forward rejected promises to the error
 * handler, so every async route is wrapped here.
 */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

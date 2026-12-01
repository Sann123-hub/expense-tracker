// Express 4 does not catch rejected promises from async handlers; wrap them.
module.exports.asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports.HttpError = class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};

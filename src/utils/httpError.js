// An error with an HTTP status code, so routes can reject bad requests with a clear message.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;

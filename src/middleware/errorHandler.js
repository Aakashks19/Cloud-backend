export function errorHandler(err, _req, res, _next) {
  const status =
    err?.statusCode ||
    (err?.name === "MulterError" ? 400 : 500);
  const message = (() => {
    if (err?.name === "MulterError") {
      if (err?.code === "LIMIT_FILE_SIZE") return "A file is too large for this upload limit.";
      if (err?.code === "LIMIT_FILE_COUNT") return "Too many files in one upload.";
      if (err?.code === "LIMIT_UNEXPECTED_FILE") return "Unexpected upload field. Use 'files'.";
      return "Upload failed";
    }
    return err?.message || "Internal Server Error";
  })();
  const details = err?.details;
  res.status(status).json({
    error: {
      message,
      ...(details ? { details } : {})
    }
  });
}


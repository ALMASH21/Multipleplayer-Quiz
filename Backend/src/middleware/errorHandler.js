export function errorHandler(error, _request, response, _next) {
  if (response.headersSent) return;

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON' },
    });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds the 16 KB limit' },
    });
  }

  console.error('HTTP request failed:', error);
  return response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'The request could not be completed',
    },
  });
}

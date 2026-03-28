// Anti-piracy middleware (server-side hooks)
// Note: robust screen-recording detection must be implemented on the frontend.

const antiPiracyHeaders = (req, res, next) => {
  // Add headers to discourage embedding in unknown contexts
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
};

export { antiPiracyHeaders };
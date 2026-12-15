export default async function handler(req, res) {
  try {
    const { default: serve } = await import("../lib/handler.js");
    return await serve(req, res);
  } catch (error) {
    console.error(
      "AGAM server initialization failed",
      error.name,
      error.code,
      error.stack?.split("\n").slice(1, 4),
    );
    if (res.headersSent) return res.end();
    res.statusCode = 503;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "Service temporarily unavailable.",
        code: error.code || error.name,
      }),
    );
  }
}

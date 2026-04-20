async function respond(promise, res) {
  try {
    const data = await promise;
    res.json({
      ok: true,
      data,
    });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      error: error.response?.data || null,
    });
  }
}

module.exports = { respond };


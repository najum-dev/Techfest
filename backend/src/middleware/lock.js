// Serialises writes (single server instance).
let tail = Promise.resolve();
export default function lock(req, res, next) {
  if (req.method === "GET") return next();
  const previous = tail;
  let done;
  tail = new Promise((resolve) => (done = resolve));
  previous.then(() => {
    if (res.destroyed) return done();
    res.once("close", done);
    next();
  });
}

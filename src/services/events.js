// Live updates with Server-Sent Events.
// Every open page keeps one connection to /api/events. When data changes, the server sends
// the name of what changed ("forecast", "reports" or "aid") and the page fetches it again.

const clients = new Set();

function subscribe(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  clients.add(res);

  // A comment line every 25 seconds stops proxies and browsers from closing an idle connection.
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    clients.delete(res);
  });
}

function broadcast(...types) {
  for (const type of types) {
    const message = `event: ${type}\ndata: {}\n\n`;
    for (const res of clients) res.write(message);
  }
}

module.exports = { subscribe, broadcast };

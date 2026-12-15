// Server-Sent Events hub: every connected client gets every item change.
const logger = require('./logger')

const clients = new Set()
const HEARTBEAT_MS = 25000
const MAX_CLIENTS = 50
// a client this far behind isn't reading (dead phone connection, stalled tab):
// drop it rather than buffer forever. The frontend resyncs when it reconnects.
const MAX_BUFFERED_BYTES = 64 * 1024

const send = (client, chunk) => {
  if (client.writableLength > MAX_BUFFERED_BYTES) {
    clients.delete(client)
    client.destroy()
    logger.info(`SSE client dropped: not reading (${clients.size} open)`)
    return
  }
  client.write(chunk)
}

const subscribe = (request, response) => {
  if (clients.size >= MAX_CLIENTS) {
    return response.status(503).json({ error: 'too many live connections' })
  }
  response.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  response.flushHeaders()
  // tell the browser how soon to retry if the connection drops
  response.write('retry: 3000\n\n')

  clients.add(response)
  logger.info(`SSE client connected (${clients.size} open)`)

  request.on('close', () => {
    clients.delete(response)
    logger.info(`SSE client disconnected (${clients.size} open)`)
  })
}

const broadcast = (type, payload) => {
  const message = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`
  for (const client of clients) {
    send(client, message)
  }
}

// comment lines keep idle connections from being closed by phones/NATs
setInterval(() => {
  for (const client of clients) {
    send(client, ': ping\n\n')
  }
}, HEARTBEAT_MS).unref()

module.exports = { subscribe, broadcast }

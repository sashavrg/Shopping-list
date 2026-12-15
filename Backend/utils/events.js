// Server-Sent Events hub: every connected client gets every item change.
const logger = require('./logger')

const clients = new Set()
const HEARTBEAT_MS = 25000

const subscribe = (request, response) => {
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
    client.write(message)
  }
}

// comment lines keep idle connections from being closed by phones/NATs
setInterval(() => {
  for (const client of clients) {
    client.write(': ping\n\n')
  }
}, HEARTBEAT_MS).unref()

module.exports = { subscribe, broadcast }

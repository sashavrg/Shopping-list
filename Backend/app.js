const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const config = require('./utils/config')
const logger = require('./utils/logger')
const itemsRouter = require('./controllers/items')
const middleware = require('./utils/middleware')
const events = require('./utils/events')

const app = express()

logger.info('connecting to', config.MONGODB_URI)

mongoose
  .connect(config.MONGODB_URI)
  .then(() => {
    logger.info('connected to MongoDB')
  })
  .catch((error) => {
    logger.error('error connection to MongoDB:', error.message)
  })

  app.use(cors())
  app.use(express.static('dist'))
  // registered before requestLogger so the long-lived stream isn't logged as a request
  app.get('/api/events', events.subscribe)
  app.use(express.json())
  app.use(middleware.requestLogger)

  app.use('/api/items', itemsRouter)

  app.use(middleware.unknownEndpoint)
  app.use(middleware.errorHandler)

  module.exports = app
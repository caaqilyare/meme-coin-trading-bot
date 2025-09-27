const winston = require('winston');
const path = require('path');
const fs = require('fs-extra');

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
fs.ensureDirSync(logsDir);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'meme-coin-bot' },
  transports: [
    // Write all logs with level 'error' and below to error.log
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    // Write all logs to combined.log
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5
    })
  ]
});

// If we're not in production, log to the console as well
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Custom logging methods
const loggers = {
  error: (message, meta = {}) => logger.error(message, meta),
  warn: (message, meta = {}) => logger.warn(message, meta),
  info: (message, meta = {}) => logger.info(message, meta),
  debug: (message, meta = {}) => logger.debug(message, meta),
  
  // Bot specific logging
  trade: (action, userId, tokenAddress, data = {}) => {
    logger.info(`Trade ${action}`, {
      userId,
      tokenAddress,
      ...data,
      timestamp: new Date().toISOString()
    });
  },
  
  api: (service, endpoint, status, duration, data = {}) => {
    logger.info(`API Call`, {
      service,
      endpoint,
      status,
      duration,
      ...data,
      timestamp: new Date().toISOString()
    });
  },
  
  user: (action, userId, data = {}) => {
    logger.info(`User ${action}`, {
      userId,
      ...data,
      timestamp: new Date().toISOString()
    });
  },
  
  error: (error, context = {}) => {
    logger.error('Bot Error', {
      message: error.message,
      stack: error.stack,
      ...context,
      timestamp: new Date().toISOString()
    });
  }
};

module.exports = loggers;

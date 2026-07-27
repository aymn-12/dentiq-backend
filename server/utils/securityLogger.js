const LOG_LEVELS = { ERROR: 0, WARN: 1, INFO: 2 };

const currentLevel = LOG_LEVELS[process.env.LOG_LEVEL] ?? LOG_LEVELS.INFO;

function sanitizeForLog(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const safe = { ...obj };
  const sensitiveKeys = ['phoneNumber', 'phone', 'deliveryAddress', 'address', 'customerName', 'notes'];
  for (const key of sensitiveKeys) {
    if (safe[key]) {
      safe[key] = safe[key].substring(0, 3) + '...';
    }
  }
  return safe;
}

const securityLogger = {
  error(msg, meta = {}) {
    if (currentLevel >= LOG_LEVELS.ERROR) {
      console.error(JSON.stringify({ level: 'ERROR', msg, timestamp: new Date().toISOString(), ...sanitizeForLog(meta) }));
    }
  },
  warn(msg, meta = {}) {
    if (currentLevel >= LOG_LEVELS.WARN) {
      console.warn(JSON.stringify({ level: 'WARN', msg, timestamp: new Date().toISOString(), ...sanitizeForLog(meta) }));
    }
  },
  info(msg, meta = {}) {
    if (currentLevel >= LOG_LEVELS.INFO) {
      console.log(JSON.stringify({ level: 'INFO', msg, timestamp: new Date().toISOString(), ...sanitizeForLog(meta) }));
    }
  },
};

module.exports = securityLogger;

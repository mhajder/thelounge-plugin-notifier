'use strict';

class PluginLogger {
  static init(loungeLogger) {
    this.logger = loungeLogger;
  }

  static info(message) {
    if (this.logger) {
      this.logger.info(message);
    } else {
      console.log(message);
    }
  }

  static error(message) {
    if (this.logger) {
      this.logger.error(message);
    } else {
      console.error(message);
    }
  }

  static warn(message) {
    if (this.logger) {
      this.logger.warn(message);
    } else {
      console.warn(message);
    }
  }

  static debug(message) {
    if (this.logger) {
      this.logger.debug(message);
    } else {
      console.debug(message);
    }
  }
}

module.exports = { PluginLogger };

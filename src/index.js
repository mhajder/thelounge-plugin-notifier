'use strict';

const fs = require('fs');
const NotificationManager = require('./notification-manager.js');
const { notifierCommand } = require('./commands.js');
const { PluginLogger } = require('./logger.js');

module.exports = {
  onServerStart(api) {
    // Initialize logger
    PluginLogger.init(api.Logger);
    PluginLogger.info('Notification plugin loaded.');

    // Determine storage path and ensure it exists
    const storageDir = api.Config.getPersistentStorageDir();
    if (!fs.existsSync(storageDir)) {
      PluginLogger.info(`Creating storage directory: ${storageDir}`);
      fs.mkdirSync(storageDir, { recursive: true });
    }

    // Initialize notification manager
    NotificationManager.init(storageDir, api);

    // Create a wrapper for the notifier command that auto-registers the client
    const wrappedNotifierCommand = (client, target, cmd, args) => {
      NotificationManager.registerClient(client);
      return notifierCommand(client, target, cmd, args);
    };

    // Register commands
    api.Commands.add('notifier', { input: wrappedNotifierCommand });
    PluginLogger.info('Command /notifier registered with auto-registration');
  },

  onServerStop() {
    PluginLogger.info('Notification plugin stopping...');
    NotificationManager.destroy();
  },
};

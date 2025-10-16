'use strict';

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { PluginLogger } = require('./logger.js');

/**
 * Manages notification configurations and sending for users
 */
class NotificationManager {
  constructor() {
    this.storageDir = null;
    this.api = null;
    this.userConfigs = new Map();
    this.registeredClients = new Map(); // userId -> client (internal client)
    this.messageListeners = new Map(); // userId -> listener function
  }

  init(storageDir, api) {
    this.storageDir = storageDir;
    this.api = api;
  }

  destroy() {
    // Restore original emit methods
    for (const client of this.registeredClients.values()) {
      if (client && client._originalEmit) {
        client.emit = client._originalEmit;
        delete client._originalEmit;
      }
    }
    this.messageListeners.clear();
    this.registeredClients.clear();
    this.userConfigs.clear();
    PluginLogger.info('NotificationManager destroyed');
  }

  /**
   * Register a client from internal client object (when we don't have PublicClient)
   */
  registerInternalClient(internalClient) {
    const userId = internalClient.name || internalClient.id || 'unknown';

    // Don't register twice
    if (this.registeredClients.has(userId)) {
      return false; // Already registered
    }

    this.registeredClients.set(userId, internalClient);

    // Wrap the client's emit method to intercept 'msg' events
    if (!internalClient._originalEmit) {
      internalClient._originalEmit = internalClient.emit;
      const self = this; // Capture this for the closure
      internalClient.emit = function (...args) {
        // Call original emit first
        const result = internalClient._originalEmit.apply(internalClient, args);

        // If this is a 'msg' event, process it for notifications
        if (args[0] === 'msg' && args[1]) {
          self.handleMessage(userId, internalClient, args[1]);
        }

        return result;
      };
    }

    return true; // Successfully registered
  }

  /**
   * Register a client to monitor for highlighted messages
   */
  registerClient(publicClient) {
    const userId = this.getUserId(publicClient);
    const internalClient = publicClient.client;

    if (!internalClient) {
      PluginLogger.warn(`Unable to access internal client for user ${userId}`);
      return;
    }

    // Don't register twice
    if (this.registeredClients.has(userId)) {
      return; // Already registered, no need to log
    }

    this.registeredClients.set(userId, internalClient);

    // The client object uses socket.io to emit events, not EventEmitter
    // We need to wrap the client's emit method to intercept 'msg' events
    if (!internalClient._originalEmit) {
      internalClient._originalEmit = internalClient.emit;
      internalClient.emit = (...args) => {
        // Call original emit first
        const result = internalClient._originalEmit.apply(internalClient, args);

        // If this is a 'msg' event, process it for notifications
        if (args[0] === 'msg' && args[1]) {
          // Auto-register if somehow not registered yet
          if (!this.registeredClients.has(userId)) {
            this.registeredClients.set(userId, internalClient);
          }
          this.handleMessage(userId, internalClient, args[1]);
        }

        return result;
      };
    }
  }

  /**
   * Get unique user identifier from client
   */
  getUserId(client) {
    // The command handler receives a PublicClient wrapper
    // The actual client object is at client.client
    const actualClient = client.client || client;
    const userId = actualClient.name || actualClient.id || client.name || client.id || 'unknown';

    if (userId === 'unknown') {
      PluginLogger.warn(
        `Unable to determine userId. client keys: ${Object.keys(client).join(', ')}`
      );
      if (actualClient !== client) {
        PluginLogger.warn(`actualClient keys: ${Object.keys(actualClient).join(', ')}`);
      }
    }

    return userId;
  }

  /**
   * Load notification configuration for a specific user
   */
  loadUserConfig(userId) {
    const configPath = path.join(this.storageDir, `notifications-${userId}.json`);
    try {
      if (fs.existsSync(configPath)) {
        const configData = fs.readFileSync(configPath, 'utf8');
        const config = JSON.parse(configData);
        this.userConfigs.set(userId, config);
      } else {
        // Create default config
        const defaultConfig = {
          enabled: false,
          channels: {},
        };
        this.userConfigs.set(userId, defaultConfig);
        this.saveUserConfig(userId);
      }
    } catch (error) {
      PluginLogger.error(`Failed to load config for user ${userId}: ${error.message}`);
      // Create default config on error
      const defaultConfig = {
        enabled: false,
        channels: {},
      };
      this.userConfigs.set(userId, defaultConfig);
    }
  }

  /**
   * Save notification configuration for a user
   */
  saveUserConfig(userId) {
    const config = this.userConfigs.get(userId);
    if (!config) return;

    const configPath = path.join(this.storageDir, `notifications-${userId}.json`);
    try {
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    } catch (error) {
      PluginLogger.error(`Failed to save config for user ${userId}: ${error.message}`);
    }
  }

  /**
   * Get user configuration
   */
  getUserConfig(userId) {
    if (!this.userConfigs.has(userId)) {
      this.loadUserConfig(userId);
    }
    return this.userConfigs.get(userId);
  }

  /**
   * Handle incoming messages and check for highlights
   */
  handleMessage(userId, client, data) {
    try {
      const msg = data.msg;
      const chanId = data.chan;

      // Skip if no message
      if (!msg) {
        return;
      }

      // Skip own messages
      if (msg.self) {
        return;
      }

      // Get user config first to check if enabled
      const config = this.getUserConfig(userId);
      if (!config.enabled) {
        return;
      }

      // Only process if message has highlight flag set by The Lounge
      // The Lounge already handles highlight detection including:
      // - User's nickname
      // - Custom highlight words from settings
      // - Private messages
      if (!msg.highlight) {
        return;
      }

      // Find the channel and network
      // We need to search through all networks to find which one contains this channel
      let chan = null;
      let network = null;

      for (const net of client.networks) {
        const foundChan = net.channels.find(ch => ch.id === chanId);
        if (foundChan) {
          chan = foundChan;
          network = net;
          break;
        }
      }

      if (!chan || !network) {
        PluginLogger.warn(
          `Channel or network not found for chanId ${chanId}. Networks: ${client.networks.length}`
        );
        return;
      }

      // Check if channel is muted
      if (chan.muted) {
        return;
      }

      // The Lounge already handles:
      // - Highlight word matching (highlightRegex)
      // - Highlight exceptions (highlightExceptionRegex)
      // So if msg.highlight is true, we should send the notification
      this.sendNotifications(userId, network, chan, msg);
    } catch (error) {
      PluginLogger.error(`Error handling message: ${error.message}`);
      PluginLogger.error(error.stack);
    }
  }

  /**
   * Send notifications through configured channels
   */
  async sendNotifications(userId, network, channel, msg) {
    const config = this.getUserConfig(userId);

    const notificationData = {
      network: network.name || network.host,
      channel: channel.name || channel.id || 'Unknown',
      from: msg.from ? msg.from.nick : 'System',
      message: msg.text,
    };

    const promises = [];

    // Send to each configured channel
    for (const [channelType, channelConfig] of Object.entries(config.channels)) {
      if (channelConfig.enabled) {
        promises.push(this.sendToChannel(channelType, channelConfig, notificationData));
      }
    }

    try {
      await Promise.all(promises);
    } catch (error) {
      PluginLogger.error(`Error sending notifications: ${error.message}`);
    }
  }

  /**
   * Send notification to a specific channel type
   */
  async sendToChannel(channelType, channelConfig, data) {
    try {
      switch (channelType) {
        case 'discord':
          await this.sendDiscordWebhook(channelConfig, data);
          break;
        case 'telegram':
          await this.sendTelegramMessage(channelConfig, data);
          break;
        case 'slack':
          await this.sendSlackWebhook(channelConfig, data);
          break;
        default:
          PluginLogger.warn(`Unknown notification channel type: ${channelType}`);
      }
    } catch (error) {
      PluginLogger.error(`Failed to send ${channelType} notification: ${error.message}`);
    }
  }

  /**
   * Send Discord webhook notification
   */
  async sendDiscordWebhook(config, data) {
    const payload = {
      embeds: [
        {
          title: `Highlight in ${data.channel}`,
          description: data.message,
          color: 0x00ff00,
          fields: [
            { name: 'Network', value: data.network, inline: true },
            { name: 'From', value: data.from, inline: true },
          ],
        },
      ],
    };

    await axios.post(config.webhookUrl, payload);
  }

  /**
   * Send Telegram message
   */
  async sendTelegramMessage(config, data) {
    const message =
      `🔔 *Highlight in ${data.channel}*\n\n` +
      `*Network:* ${data.network}\n` +
      `*From:* ${data.from}\n` +
      `*Message:* ${data.message}`;

    const payload = {
      chat_id: config.chatId,
      text: message,
      parse_mode: 'Markdown',
    };

    await axios.post(`https://api.telegram.org/bot${config.botToken}/sendMessage`, payload);
  }

  /**
   * Send Slack webhook notification
   */
  async sendSlackWebhook(config, data) {
    const payload = {
      text: `Highlight in ${data.channel}`,
      attachments: [
        {
          color: 'good',
          fields: [
            { title: 'Network', value: data.network, short: true },
            { title: 'From', value: data.from, short: true },
            { title: 'Message', value: data.message, short: false },
          ],
        },
      ],
    };

    await axios.post(config.webhookUrl, payload);
  }
}

module.exports = new NotificationManager();

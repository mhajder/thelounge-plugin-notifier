'use strict';

const NotificationManager = require('./notification-manager.js');
const { PluginLogger } = require('./logger.js');

/**
 * Handle /notifier command
 * Note: Client registration is handled by the wrapper in index.js
 */
function notifierCommand(pub, netChan, cmd, args) {
  const client = pub;
  const chan = netChan.chan;
  const userId = pub.client.name || pub.client.id || 'unknown';

  if (!args.length) {
    return showHelp(client, chan);
  }

  const subcommand = args[0].toLowerCase();
  const restArgs = args.slice(1);

  switch (subcommand) {
    case 'enable':
      return enableNotifications(client, chan, userId);
    case 'disable':
      return disableNotifications(client, chan, userId);
    case 'status':
      return showStatus(client, chan, userId);
    case 'add':
      return addChannel(client, chan, userId, restArgs);
    case 'remove':
      return removeChannel(client, chan, userId, restArgs);
    case 'list':
      return listChannels(client, chan, userId);
    case 'test':
      return testNotifications(client, chan, userId, restArgs);
    default:
      return showHelp(client, chan);
  }
}

function showHelp(client, chan) {
  const helpText = [
    'Notification Plugin Commands:',
    '/notifier enable - Enable notifications',
    '/notifier disable - Disable notifications',
    '/notifier status - Show current configuration',
    '/notifier add <type> <config> - Add notification channel',
    '  Types: discord, telegram, slack',
    '/notifier remove <type> - Remove notification channel',
    '/notifier list - List configured channels',
    '/notifier test <type> - Test notification channel',
    '',
    'Note: Configure highlight words in The Lounge settings (Settings → Highlights)',
    'Use Highlight Exceptions to exclude words from triggering notifications',
  ];

  helpText.forEach(line => {
    client.sendMessage(line, chan);
  });
}

function enableNotifications(client, chan, userId) {
  const config = NotificationManager.getUserConfig(userId);
  config.enabled = true;
  NotificationManager.saveUserConfig(userId);

  client.sendMessage('Notifications enabled!', chan);
}

function disableNotifications(client, chan, userId) {
  const config = NotificationManager.getUserConfig(userId);
  config.enabled = false;
  NotificationManager.saveUserConfig(userId);

  client.sendMessage('Notifications disabled!', chan);
}

function showStatus(client, chan, userId) {
  const config = NotificationManager.getUserConfig(userId);
  const status = config.enabled ? 'Enabled' : 'Disabled';
  const channelCount = Object.keys(config.channels).length;

  const statusText = [`Notifications: ${status}`, `Configured channels: ${channelCount}`];

  statusText.forEach(line => {
    client.sendMessage(line, chan);
  });
}

function addChannel(client, chan, userId, args) {
  if (args.length < 1) {
    client.sendMessage('Usage: /notifier add <type> <config>', chan);
    return;
  }

  const type = args[0].toLowerCase();
  const config = NotificationManager.getUserConfig(userId);

  try {
    switch (type) {
      case 'discord':
        if (args.length < 2) {
          throw new Error('Discord webhook URL required');
        }
        config.channels.discord = {
          enabled: true,
          webhookUrl: args[1],
        };
        break;

      case 'telegram':
        if (args.length < 3) {
          throw new Error('Telegram bot token and chat ID required');
        }
        config.channels.telegram = {
          enabled: true,
          botToken: args[1],
          chatId: args[2],
        };
        break;

      case 'slack':
        if (args.length < 2) {
          throw new Error('Slack webhook URL required');
        }
        config.channels.slack = {
          enabled: true,
          webhookUrl: args[1],
        };
        break;

      default:
        throw new Error(`Unknown channel type: ${type}`);
    }

    NotificationManager.saveUserConfig(userId);
    client.sendMessage(`${type} notifications configured!`, chan);
  } catch (error) {
    client.sendMessage(`Error: ${error.message}`, chan);
  }
}

function removeChannel(client, chan, userId, args) {
  if (args.length < 1) {
    client.sendMessage('Usage: /notifier remove <type>', chan);
    return;
  }

  const type = args[0].toLowerCase();
  const config = NotificationManager.getUserConfig(userId);

  if (config.channels[type]) {
    delete config.channels[type];
    NotificationManager.saveUserConfig(userId);
    client.sendMessage(`${type} notifications removed!`, chan);
  } else {
    client.sendMessage(`${type} notifications not configured`, chan);
  }
}

function listChannels(client, chan, userId) {
  const config = NotificationManager.getUserConfig(userId);
  const channels = Object.keys(config.channels);

  if (channels.length === 0) {
    client.sendMessage('No notification channels configured', chan);
    return;
  }

  const channelList = ['Configured channels:'].concat(
    channels.map(
      channel => `- ${channel} (${config.channels[channel].enabled ? 'enabled' : 'disabled'})`
    )
  );

  channelList.forEach(line => {
    client.sendMessage(line, chan);
  });
}

async function testNotifications(client, chan, userId, args) {
  if (args.length < 1) {
    client.sendMessage('Usage: /notifier test <type>', chan);
    return;
  }

  const type = args[0].toLowerCase();
  const config = NotificationManager.getUserConfig(userId);

  if (!config.channels[type]) {
    client.sendMessage(`${type} notifications not configured`, chan);
    return;
  }

  try {
    const testData = {
      network: 'TestNetwork',
      channel: 'test',
      from: 'TestUser',
      message: 'This is a test notification',
    };

    await NotificationManager.sendToChannel(type, config.channels[type], testData);
    client.sendMessage(`Test notification sent to ${type}!`, chan);
  } catch (error) {
    PluginLogger.error(`Test notification failed: ${error.message}`);
    client.sendMessage(`Test notification failed: ${error.message}`, chan);
  }
}

module.exports = { notifierCommand };

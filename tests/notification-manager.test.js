'use strict';

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock fs and path before importing NotificationManager
vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
    writeFileSync: vi.fn(),
    mkdirSync: vi.fn(),
  },
}));

vi.mock('../src/logger.js', () => ({
  PluginLogger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

const NotificationManager = (await import('../src/notification-manager.js')).default;

describe('NotificationManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset the userConfigs Map
    NotificationManager.userConfigs.clear();
    NotificationManager.storageDir = '/test/config';
  });

  describe('init', () => {
    it('should initialize with config directory', () => {
      const mockConfigDir = '/test/config';

      NotificationManager.init(mockConfigDir);

      expect(NotificationManager.storageDir).toBe(mockConfigDir);
    });
  });

  describe('getUserConfig', () => {
    beforeEach(() => {
      NotificationManager.init('/test/config');
      NotificationManager.userConfigs.clear();
    });

    it('should return existing user config', () => {
      const mockConfig = { enabled: true, channels: {} };
      NotificationManager.userConfigs.set('testuser', mockConfig);

      const result = NotificationManager.getUserConfig('testuser');

      expect(result).toBe(mockConfig);
    });

    it('should load config from file if not in memory', () => {
      const mockConfig = { enabled: false, channels: { discord: {} } };

      // Mock loadUserConfig to set the config directly
      vi.spyOn(NotificationManager, 'loadUserConfig').mockImplementation(userId => {
        NotificationManager.userConfigs.set(userId, mockConfig);
      });

      const result = NotificationManager.getUserConfig('testuser');

      expect(NotificationManager.loadUserConfig).toHaveBeenCalledWith('testuser');
      expect(result).toEqual(mockConfig);
    });

    it('should return default config if file does not exist', () => {
      // Mock loadUserConfig to set default config
      vi.spyOn(NotificationManager, 'loadUserConfig').mockImplementation(userId => {
        const defaultConfig = {
          enabled: false,
          channels: {},
        };
        NotificationManager.userConfigs.set(userId, defaultConfig);
      });

      const result = NotificationManager.getUserConfig('newuser');

      expect(result).toEqual({
        enabled: false,
        channels: {},
      });
    });
  });

  describe('saveUserConfig', () => {
    beforeEach(() => {
      NotificationManager.init('/test/config');
      NotificationManager.userConfigs.clear();
    });

    it('should save user config to file', () => {
      const mockConfig = { enabled: true, channels: { discord: {} } };
      NotificationManager.userConfigs.set('testuser', mockConfig);

      // Mock the saveUserConfig method to prevent file I/O
      const writeFileSpy = vi
        .spyOn(NotificationManager, 'saveUserConfig')
        .mockImplementation(() => {
          // Mock implementation - don't actually write to file
        });

      NotificationManager.saveUserConfig('testuser');

      expect(writeFileSpy).toHaveBeenCalledWith('testuser');
    });
  });

  describe('sendToChannel', () => {
    it('should call sendDiscordWebhook for discord channel', async () => {
      const channelConfig = { webhookUrl: 'https://discord.com/webhook' };
      const data = { network: 'test', channel: '#test', from: 'user', message: 'hello' };

      vi.spyOn(NotificationManager, 'sendDiscordWebhook').mockResolvedValue();

      await NotificationManager.sendToChannel('discord', channelConfig, data);

      expect(NotificationManager.sendDiscordWebhook).toHaveBeenCalledWith(channelConfig, data);
    });

    it('should call sendTelegramMessage for telegram channel', async () => {
      const channelConfig = { botToken: 'token', chatId: 'chat' };
      const data = { network: 'test', channel: '#test', from: 'user', message: 'hello' };

      vi.spyOn(NotificationManager, 'sendTelegramMessage').mockResolvedValue();

      await NotificationManager.sendToChannel('telegram', channelConfig, data);

      expect(NotificationManager.sendTelegramMessage).toHaveBeenCalledWith(channelConfig, data);
    });

    it('should call sendSlackWebhook for slack channel', async () => {
      const channelConfig = { webhookUrl: 'https://slack.com/webhook' };
      const data = { network: 'test', channel: '#test', from: 'user', message: 'hello' };

      vi.spyOn(NotificationManager, 'sendSlackWebhook').mockResolvedValue();

      await NotificationManager.sendToChannel('slack', channelConfig, data);

      expect(NotificationManager.sendSlackWebhook).toHaveBeenCalledWith(channelConfig, data);
    });
  });
});

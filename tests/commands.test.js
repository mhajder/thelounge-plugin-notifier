'use strict';

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

// Mock logger only
vi.mock('../src/logger.js', () => ({
  PluginLogger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

// Use require to get the same cached instance that commands.js gets
const NotificationManager = require('../src/notification-manager.js');
const { notifierCommand } = require('../src/commands.js');

describe('notifierCommand', () => {
  let mockClient;
  let mockChan;
  let mockNetChan;
  let sentMessages;

  beforeEach(() => {
    vi.clearAllMocks();

    // Always reinitialize NotificationManager for each test
    NotificationManager.init('/test/config', {});
    NotificationManager.userConfigs.clear();

    // Mock saveUserConfig to prevent file I/O errors
    vi.spyOn(NotificationManager, 'saveUserConfig').mockImplementation(() => {
      // Mock - don't actually try to save to filesystem
    });

    sentMessages = [];

    mockChan = {
      id: 1,
      name: '#test',
    };

    mockClient = {
      client: {
        name: 'testuser',
        id: 'user123',
      },
      sendMessage: vi.fn(message => {
        sentMessages.push(message);
      }),
    };

    mockNetChan = {
      chan: mockChan,
    };
  });

  describe('help command', () => {
    it('should show help when no arguments provided', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', []);

      expect(mockClient.sendMessage).toHaveBeenCalled();
      expect(sentMessages.some(msg => msg.includes('Notification Plugin Commands'))).toBe(true);
    });

    it('should show help for unknown subcommand', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['unknown']);

      expect(mockClient.sendMessage).toHaveBeenCalled();
      expect(sentMessages.some(msg => msg.includes('Notification Plugin Commands'))).toBe(true);
    });
  });

  describe('enable command', () => {
    it('should enable notifications', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['enable']);

      expect(sentMessages.some(msg => msg.includes('Notifications enabled'))).toBe(true);
      expect(mockClient.sendMessage).toHaveBeenCalled();
    });
  });

  describe('disable command', () => {
    it('should disable notifications', () => {
      // First enable, then disable
      notifierCommand(mockClient, mockNetChan, 'notifier', ['enable']);
      sentMessages = [];

      notifierCommand(mockClient, mockNetChan, 'notifier', ['disable']);

      expect(sentMessages.some(msg => msg.includes('Notifications disabled'))).toBe(true);
    });
  });

  describe('status command', () => {
    it('should show status', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['status']);

      expect(sentMessages.some(msg => msg.includes('Notifications:'))).toBe(true);
      expect(sentMessages.some(msg => msg.includes('Configured channels:'))).toBe(true);
    });
  });

  describe('add command', () => {
    it('should add discord channel', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', [
        'add',
        'discord',
        'https://discord.com/api/webhooks/123',
      ]);

      expect(sentMessages.some(msg => msg.includes('discord notifications configured'))).toBe(true);
    });

    it('should add telegram channel', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', [
        'add',
        'telegram',
        'bot123:token',
        'chat456',
      ]);

      expect(sentMessages.some(msg => msg.includes('telegram notifications configured'))).toBe(
        true
      );
    });

    it('should add slack channel', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', [
        'add',
        'slack',
        'https://hooks.slack.com/services/123',
      ]);

      expect(sentMessages.some(msg => msg.includes('slack notifications configured'))).toBe(true);
    });

    it('should show error when missing arguments', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['add', 'discord']);

      expect(sentMessages.some(msg => msg.includes('Error'))).toBe(true);
    });
  });

  describe('remove command', () => {
    it('should remove configured channel', () => {
      // First add a channel
      notifierCommand(mockClient, mockNetChan, 'notifier', [
        'add',
        'discord',
        'https://example.com',
      ]);
      sentMessages = [];

      // Then remove it
      notifierCommand(mockClient, mockNetChan, 'notifier', ['remove', 'discord']);

      expect(sentMessages.some(msg => msg.includes('discord notifications removed'))).toBe(true);
    });

    it('should show message when channel not configured', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['remove', 'discord']);

      expect(sentMessages.some(msg => msg.includes('not configured'))).toBe(true);
    });
  });

  describe('list command', () => {
    it('should show message when no channels configured', () => {
      notifierCommand(mockClient, mockNetChan, 'notifier', ['list']);

      expect(sentMessages.some(msg => msg.includes('No notification channels configured'))).toBe(
        true
      );
    });

    it('should list configured channels', () => {
      // Add a channel first
      notifierCommand(mockClient, mockNetChan, 'notifier', [
        'add',
        'discord',
        'https://example.com',
      ]);
      sentMessages = [];

      notifierCommand(mockClient, mockNetChan, 'notifier', ['list']);

      expect(sentMessages.some(msg => msg.includes('Configured channels'))).toBe(true);
      expect(sentMessages.some(msg => msg.includes('discord'))).toBe(true);
    });
  });
});

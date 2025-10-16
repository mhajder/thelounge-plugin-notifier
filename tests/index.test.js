'use strict';

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

// Mock the dependencies before creating require
vi.mock('../src/notification-manager.js', () => {
  return {
    default: {
      init: vi.fn(),
      destroy: vi.fn(),
      registerClient: vi.fn(),
      getUserConfig: vi.fn(),
      sendToChannel: vi.fn(),
    },
  };
});

vi.mock('../src/logger.js', () => ({
  PluginLogger: {
    init: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

// Use Node's built-in require to get the modules
const NotificationManager = require('../src/notification-manager.js');
const { PluginLogger } = require('../src/logger.js');
const plugin = require('../src/index.js');
const fs = require('fs');

describe('Plugin Index', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Spy on fs methods to prevent actual file operations
    vi.spyOn(fs, 'existsSync').mockReturnValue(false);
    vi.spyOn(fs, 'mkdirSync').mockImplementation(() => {});
  });

  afterEach(() => {
    // Restore fs spies
    vi.restoreAllMocks();
  });

  it('should export onServerStart function', () => {
    expect(plugin.onServerStart).toBeDefined();
    expect(typeof plugin.onServerStart).toBe('function');
  });

  it('should export onServerStop function', () => {
    expect(plugin.onServerStop).toBeDefined();
    expect(typeof plugin.onServerStop).toBe('function');
  });

  describe('onServerStart', () => {
    it('should initialize logger and notification manager', () => {
      // Spy on the init and info methods so we can track calls
      const initSpy = vi.spyOn(PluginLogger, 'init');
      const nmInitSpy = vi.spyOn(NotificationManager, 'init');

      const mockApi = {
        Logger: {
          info: vi.fn(),
          error: vi.fn(),
        },
        Config: {
          getPersistentStorageDir: vi.fn(() => '/tmp/lounge-test'),
        },
        Commands: {
          add: vi.fn(),
        },
      };

      plugin.onServerStart(mockApi);

      expect(initSpy).toHaveBeenCalledWith(mockApi.Logger);
      expect(nmInitSpy).toHaveBeenCalledWith('/tmp/lounge-test', mockApi);
      expect(mockApi.Commands.add).toHaveBeenCalledWith(
        'notifier',
        expect.objectContaining({
          input: expect.any(Function),
        })
      );
    });
  });

  describe('onServerStop', () => {
    it('should call NotificationManager.destroy', () => {
      // Spy on the destroy method
      const destroySpy = vi.spyOn(NotificationManager, 'destroy');
      const infoSpy = vi.spyOn(PluginLogger, 'info');

      plugin.onServerStop();

      expect(destroySpy).toHaveBeenCalled();
      expect(infoSpy).toHaveBeenCalledWith('Notification plugin stopping...');
    });
  });
});

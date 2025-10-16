'use strict';

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PluginLogger } from '../src/logger.js';

describe('PluginLogger', () => {
  beforeEach(() => {
    // Reset logger before each test
    PluginLogger.logger = null;
  });

  describe('init', () => {
    it('should initialize with a lounge logger', () => {
      const mockLogger = {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      };

      PluginLogger.init(mockLogger);
      expect(PluginLogger.logger).toBe(mockLogger);
    });
  });

  describe('logging methods', () => {
    it('should call lounge logger info method when initialized', () => {
      const mockLogger = {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      };

      PluginLogger.init(mockLogger);
      PluginLogger.info('test message');

      expect(mockLogger.info).toHaveBeenCalledWith('test message');
    });

    it('should call lounge logger error method when initialized', () => {
      const mockLogger = {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      };

      PluginLogger.init(mockLogger);
      PluginLogger.error('error message');

      expect(mockLogger.error).toHaveBeenCalledWith('error message');
    });

    it('should call lounge logger warn method when initialized', () => {
      const mockLogger = {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      };

      PluginLogger.init(mockLogger);
      PluginLogger.warn('warn message');

      expect(mockLogger.warn).toHaveBeenCalledWith('warn message');
    });

    it('should call lounge logger debug method when initialized', () => {
      const mockLogger = {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
      };

      PluginLogger.init(mockLogger);
      PluginLogger.debug('debug message');

      expect(mockLogger.debug).toHaveBeenCalledWith('debug message');
    });

    it('should fallback to console.log when logger not initialized', () => {
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      PluginLogger.info('test message');

      expect(consoleLogSpy).toHaveBeenCalledWith('test message');
      consoleLogSpy.mockRestore();
    });

    it('should fallback to console.error when logger not initialized', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      PluginLogger.error('error message');

      expect(consoleErrorSpy).toHaveBeenCalledWith('error message');
      consoleErrorSpy.mockRestore();
    });

    it('should fallback to console.warn when logger not initialized', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      PluginLogger.warn('warn message');

      expect(consoleWarnSpy).toHaveBeenCalledWith('warn message');
      consoleWarnSpy.mockRestore();
    });

    it('should fallback to console.debug when logger not initialized', () => {
      const consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

      PluginLogger.debug('debug message');

      expect(consoleDebugSpy).toHaveBeenCalledWith('debug message');
      consoleDebugSpy.mockRestore();
    });
  });
});

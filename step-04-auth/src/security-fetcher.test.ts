// Tests for security-fetcher.ts
// Tests CIMD document fetching with redirect protection and cache revalidation

import { describe, it, expect, beforeEach, vi, beforeAll } from 'vitest';
import { REDIRECT_STATUS_CODES, ALLOWED_REDIRECT_STATUS } from './security-fetcher';

// Mock fetch globally BEFORE importing the module
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('CIMD Security Fetcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  describe('REDIRECT_STATUS_CODES', () => {
    it('includes all forbidden redirect codes', () => {
      expect(REDIRECT_STATUS_CODES.has(301)).toBe(true);
      expect(REDIRECT_STATUS_CODES.has(302)).toBe(true);
      expect(REDIRECT_STATUS_CODES.has(303)).toBe(true);
      expect(REDIRECT_STATUS_CODES.has(307)).toBe(true);
      expect(REDIRECT_STATUS_CODES.has(308)).toBe(true);
    });

    it('does not include 304', () => {
      expect(REDIRECT_STATUS_CODES.has(304)).toBe(false);
    });
  });

  describe('ALLOWED_REDIRECT_STATUS', () => {
    it('includes only 304', () => {
      expect(ALLOWED_REDIRECT_STATUS.has(304)).toBe(true);
      expect(ALLOWED_REDIRECT_STATUS.size).toBe(1);
    });
  });

  describe('fetchCimdDocument', () => {
    it('returns data for successful 200 response with JSON content-type', async () => {
      const { fetchCimdDocument: fetchCimdDocument1 } = await import('./security-fetcher');
      const mockData = { client_id: 'https://example.com/client.json', client_name: 'Test' };
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockData
      });

      const { fetchCimdDocument: fetchCimdDocument2 } = await import('./security-fetcher');
      const result = await fetchCimdDocument2('https://example.com/client.json');

      expect(result.status).toBe(200);
      expect(result.data).toEqual(mockData);
      expect(result.fromCache).toBe(false);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/client.json',
        expect.objectContaining({
          redirect: 'manual',
          headers: expect.objectContaining({ 'Accept': 'application/json' })
        })
      );
    });

    it('returns 304 with fromCache true for cache revalidation', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 304,
        statusText: 'Not Modified',
        headers: new Headers({ 'etag': '"abc123"' })
      });

      const { fetchCimdDocument: fetchCimdDocument3 } = await import('./security-fetcher');
      const result = await fetchCimdDocument3('https://example.com/client.json');

      expect(result.status).toBe(304);
      expect(result.data).toBeNull();
      expect(result.fromCache).toBe(true);
      expect(result.etag).toBe('"abc123"');
    });

    it('throws CimdSecurityError for 301 redirect', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 301,
        statusText: 'Moved Permanently',
        headers: new Headers({ 'location': 'https://evil.com/client.json' })
      });

      const { fetchCimdDocument: fetchCimdDocument4 } = await import('./security-fetcher');
      await expect(fetchCimdDocument4('https://example.com/client.json'))
        .rejects.toThrow('Redirect');
    });

    it('throws CimdSecurityError for 302 redirect', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 302,
        statusText: 'Found',
        headers: new Headers({ 'location': 'https://evil.com/client.json' })
      });

      const { fetchCimdDocument: fetchCimdDocument5 } = await import('./security-fetcher');
      await expect(fetchCimdDocument5('https://example.com/client.json'))
        .rejects.toThrow('Redirect');
    });

    it('throws CimdSecurityError for 303 redirect', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 303,
        statusText: 'See Other',
        headers: new Headers({ 'location': 'https://evil.com/client.json' })
      });

      const { fetchCimdDocument: fetchCimdDocument6 } = await import('./security-fetcher');
      await expect(fetchCimdDocument6('https://example.com/client.json'))
        .rejects.toThrow('Redirect');
    });

    it('throws CimdSecurityError for 307 redirect', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 307,
        statusText: 'Temporary Redirect',
        headers: new Headers({ 'location': 'https://evil.com/client.json' })
      });

      const { fetchCimdDocument: fetchCimdDocument7 } = await import('./security-fetcher');
      await expect(fetchCimdDocument7('https://example.com/client.json'))
        .rejects.toThrow('Redirect');
    });

    it('throws CimdSecurityError for 308 redirect', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 308,
        statusText: 'Permanent Redirect',
        headers: new Headers({ 'location': 'https://evil.com/client.json' })
      });

      const { fetchCimdDocument: fetchCimdDocument8 } = await import('./security-fetcher');
      await expect(fetchCimdDocument8('https://example.com/client.json'))
        .rejects.toThrow('Redirect');
    });

    it('throws CimdSecurityError for non-JSON content-type', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'text/html' }),
        json: async () => ({})
      });

      const { fetchCimdDocument: fetchCimdDocument9 } = await import('./security-fetcher');
      await expect(fetchCimdDocument9('https://example.com/client.json'))
        .rejects.toThrow('Invalid content-type');
    });

    it('throws CimdSecurityError for 404', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 404,
        statusText: 'Not Found',
        headers: new Headers({})
      });

      const { fetchCimdDocument: fetchCimdDocument10 } = await import('./security-fetcher');
      await expect(fetchCimdDocument10('https://example.com/client.json'))
        .rejects.toThrow('Failed to fetch CIMD document');
    });

    it('throws CimdSecurityError for 500', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 500,
        statusText: 'Internal Server Error',
        headers: new Headers({})
      });

      const { fetchCimdDocument: fetchCimdDocument11 } = await import('./security-fetcher');
      await expect(fetchCimdDocument11('https://example.com/client.json'))
        .rejects.toThrow('Failed to fetch CIMD document');
    });

    it('uses manual redirect mode', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({})
      });

      const { fetchCimdDocument: fetchCimdDocument12 } = await import('./security-fetcher');
      await fetchCimdDocument12('https://example.com/client.json');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/client.json',
        expect.objectContaining({ redirect: 'manual' })
      );
    });

    it('includes Accept: application/json header', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({})
      });

      const { fetchCimdDocument: fetchCimdDocument13 } = await import('./security-fetcher');
      await fetchCimdDocument13('https://example.com/client.json');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/client.json',
        expect.objectContaining({
          headers: expect.objectContaining({ 'Accept': 'application/json' })
        })
      );
    });

    it('sets timeout', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({})
      });

      const { fetchCimdDocument: fetchCimdDocument14 } = await import('./security-fetcher');
      await fetchCimdDocument14('https://example.com/client.json', { timeout: 5000 });

      const fetchCall = mockFetch.mock.calls[0][1];
      expect(fetchCall.signal).toBeDefined();
    });
  });

  describe('CimdCache', () => {
    it('returns null for missing key', async () => {
      const { CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      const result = await cache.get('https://example.com/missing.json');
      expect(result).toBeNull();
    });

    it('stores and retrieves data with ETag', async () => {
      const { CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      const data = { client_id: 'test' };
      const etag = '"abc123"';

      await cache.set('https://example.com/client.json', data, etag);
      const entry = await cache.get('https://example.com/client.json');

      expect(entry).not.toBeNull();
      expect(entry?.data).toEqual(data);
      expect(entry?.etag).toBe(etag);
    });

    it('returns null for expired entry', async () => {
      const { CimdCache } = await import('./security-fetcher');
      const data = { client_id: 'test' };
      const etag = '"abc123"';

      const cache = new (await import('./security-fetcher')).CimdCache();
      (cache as any).defaultTtl = 1;

      await cache.set('https://example.com/client.json', data, etag);

      await new Promise(resolve => setTimeout(resolve, 10));

      const result = await cache.get('https://example.com/client.json');
      expect(result).toBeNull();
    });

    it('deletes entry', async () => {
      const { CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      await cache.set('https://example.com/client.json', { test: true }, '"etag"');
      await cache.delete('https://example.com/client.json');
      const result = await cache.get('https://example.com/client.json');
      expect(result).toBeNull();
    });

    it('clears all entries', async () => {
      const { CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      await cache.set('https://a.com/client.json', { a: 1 }, '"1"');
      await cache.set('https://b.com/client.json', { b: 1 }, '"2"');
      await cache.clear();

      expect(await cache.get('https://a.com/client.json')).toBeNull();
      expect(await cache.get('https://b.com/client.json')).toBeNull();
    });
  });

  describe('fetchCimdWithCache', () => {
    it('fetches and caches on first request', async () => {
      const { fetchCimdWithCache, CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      const mockData = { client_id: 'https://example.com/client.json' };
      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json', 'etag': '"abc123"' }),
        json: async () => mockData
      });

      const { fetchCimdWithCache: fetchCimdWithCache1 } = await import('./security-fetcher');
      const result = await fetchCimdWithCache1('https://example.com/client.json', cache);

      expect(result.data).toEqual(mockData);
      expect(result.fromCache).toBe(false);

      const cached = await cache.get('https://example.com/client.json');

      expect(cached).not.toBeNull();
      expect(cached?.data).toEqual(mockData);
      expect(cached?.etag).toBe('"abc123"');
    });

    it('returns cached data on 304', async () => {
      const { fetchCimdWithCache, CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      const cachedData = { client_id: 'https://example.com/client.json' };
      await cache.set('https://example.com/client.json', cachedData, '"etag123"');

      mockFetch.mockResolvedValueOnce({
        status: 304,
        statusText: 'Not Modified',
        headers: new Headers({ 'etag': '"etag123"' })
      });

      const { fetchCimdWithCache: fetchCimdWithCache2 } = await import('./security-fetcher');
      const result = await fetchCimdWithCache2('https://example.com/client.json', cache);

      expect(result.data).toEqual(cachedData);
      expect(result.fromCache).toBe(true);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/client.json',
        expect.objectContaining({
          headers: expect.objectContaining({ 'If-None-Match': '"etag123"' })
        })
      );
    });

    it('updates cache on new ETag', async () => {
      const { fetchCimdWithCache, CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      const oldData = { client_id: 'old' };
      const newData = { client_id: 'new' };
      await cache.set('https://example.com/client.json', oldData, '"old-etag"');

      mockFetch.mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json', 'etag': '"new-etag"' }),
        json: async () => newData
      });

      const { fetchCimdWithCache: fetchCimdWithCache3 } = await import('./security-fetcher');
      const result = await fetchCimdWithCache3('https://example.com/client.json', cache);

      expect(result.data).toEqual(newData);
      expect(result.fromCache).toBe(false);

      const cached = await cache.get('https://example.com/client.json');
      expect(cached?.data).toEqual(newData);
      expect(cached?.etag).toBe('"new-etag"');
    });

    it('sends If-None-Match header on revalidation', async () => {
      const { fetchCimdWithCache, CimdCache } = await import('./security-fetcher');
      const cache = new CimdCache();
      await cache.set('https://example.com/client.json', { test: true }, '"test-etag"');

      mockFetch.mockResolvedValueOnce({
        status: 304,
        statusText: 'Not Modified',
        headers: new Headers({ 'etag': '"test-etag"' })
      });

      const { fetchCimdWithCache: fetchCimdWithCache4 } = await import('./security-fetcher');
      await fetchCimdWithCache4('https://example.com/client.json', cache);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/client.json',
        expect.objectContaining({
          headers: expect.objectContaining({ 'If-None-Match': '"test-etag"' })
        })
      );
    });
  });

  describe('CimdSecurityError', () => {
    it('creates error with message', async () => {
      const { CimdSecurityError } = await import('./security-fetcher');
      const error = new CimdSecurityError('Test error');
      expect(error.message).toBe('Test error');
      expect(error.name).toBe('CimdSecurityError');
    });
  });

});
// Security-hardened fetcher for Client ID Metadata Documents (CIMD)
// Refuses redirects (301, 302, 303, 307, 308) but allows 304 Not Modified
// Compatible with Better Auth's CIMD plugin revalidation via If-None-Match

export interface CimdFetchOptions {
  /** Maximum number of redirect attempts (default: 0 - no redirects) */
  maxRedirects?: number;
  /** Timeout in milliseconds (default: 10000) */
  timeout?: number;
  /** Custom headers to include */
  headers?: Record<string, string>;
}

export interface CimdFetchResult<T = any> {
  data: T | null;
  status: number;
  headers: Headers;
  fromCache: boolean;
  etag?: string;
}

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const ALLOWED_REDIRECT_STATUS = new Set([304]);

/**
 * Security-hardened fetch for CIMD documents
 * - Refuses all redirects (301, 302, 303, 307, 308)
 * - Allows 304 Not Modified for cache revalidation
 * - Times out after 10 seconds
 * - Validates content-type is JSON
 */
export async function fetchCimdDocument(
  url: string,
  options: CimdFetchOptions = {}
): Promise<CimdFetchResult> {
  const {
    maxRedirects = 0,
    timeout = 10000,
    headers = {}
  } = options;

  // Build fetch options with security defaults
  const fetchOptions: RequestInit = {
    method: 'GET',
    redirect: 'manual', // Critical: don't follow redirects automatically
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'BetterAuth-CIMD/1.0',
      ...headers
    },
    signal: AbortSignal.timeout(timeout)
  };

  let currentUrl = url;
  let redirectCount = 0;

  while (true) {
    const response = await fetch(currentUrl, fetchOptions);
    const status = response.status;

    // Check for redirect
    if (REDIRECT_STATUS_CODES.has(status)) {
      redirectCount++;
      if (redirectCount > maxRedirects) {
        throw new CimdSecurityError(
          `Redirect detected (${status}) but redirects are forbidden for CIMD documents. URL: ${response.headers.get('location')}`
        );
      }
      // Even if maxRedirects > 0, we should not follow redirects for security
      throw new CimdSecurityError(
        `Redirect (${status}) not allowed for CIMD document fetching. This prevents open redirect attacks.`
      );
    }

    // Allow 304 Not Modified for cache revalidation
    if (status === 304) {
      return {
        data: null,
        status: 304,
        headers: response.headers,
        fromCache: true,
        etag: response.headers.get('etag') || undefined
      };
    }

    // Handle successful response
    if (status >= 200 && status < 300) {
      // Validate content-type
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new CimdSecurityError(
          `Invalid content-type for CIMD document: ${contentType}. Expected application/json.`
        );
      }

      const data = await response.json();
      return {
        data,
        status,
        headers: response.headers,
        fromCache: false,
        etag: response.headers.get('etag') || undefined
      };
    }

    // Handle other error statuses
    throw new CimdSecurityError(
      `Failed to fetch CIMD document: ${status} ${response.statusText}`
    );
  }
}

/**
 * CIMD cache entry for revalidation
 */
export interface CimdCacheEntry<T> {
  data: T;
  etag: string;
  timestamp: number;
  expiresAt: number;
}

/**
 * Simple in-memory cache for CIMD documents
 * In production, use KV or durable storage
 */
export class CimdCache<T = any> {
  private cache = new Map<string, CimdCacheEntry<T>>();
  private defaultTtl = 3600000; // 1 hour

  async get(url: string): Promise<CimdCacheEntry<T> | null> {
    const entry = this.cache.get(url);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(url);
      return null;
    }
    return entry;
  }

  async set(url: string, data: T, etag: string, ttl?: number): Promise<void> {
    const now = Date.now();
    this.cache.set(url, {
      data,
      etag,
      timestamp: now,
      expiresAt: now + (ttl || this.defaultTtl)
    });
  }

  async delete(url: string): Promise<void> {
    this.cache.delete(url);
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }
}

/**
 * Custom error for CIMD security violations
 */
export class CimdSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CimdSecurityError';
  }
}

/**
 * Fetch CIMD document with cache and ETag revalidation
 * - First fetch: stores data + ETag
 * - Subsequent fetches: sends If-None-Match, handles 304
 * - Refuses all redirects
 */
export async function fetchCimdWithCache<T>(
  url: string,
  cache: CimdCache<T>,
  options: CimdFetchOptions = {}
): Promise<{ data: T; fromCache: boolean }> {
  // Check cache first
  const cached = await cache.get(url);

  const headers: Record<string, string> = {
    ...options.headers
  };

  // Add ETag for revalidation if we have cached data
  if (cached) {
    headers['If-None-Match'] = cached.etag;
  }

  const result = await fetchCimdDocument(url, {
    ...options,
    headers
  });

  if (result.status === 304 && cached) {
    // Cache hit - return cached data
    return { data: cached.data, fromCache: true };
  }

  if (result.data && result.etag) {
    // Store in cache with ETag
    await cache.set(url, result.data, result.etag);
    return { data: result.data, fromCache: false };
  }

  throw new CimdSecurityError('Failed to fetch or validate CIMD document');
}

export { REDIRECT_STATUS_CODES, ALLOWED_REDIRECT_STATUS };
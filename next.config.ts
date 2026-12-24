import { withCn } from 'cn/next';
import type { NextConfig } from 'next';

function getConfiguredBasePath(): string {
  const configuredPath = process.env.APP_BASE_PATH?.trim() ?? '';

  if (!configuredPath || configuredPath === '/') {
    return '';
  }

  if (/[?#\\\s]/.test(configuredPath)) {
    throw new Error('APP_BASE_PATH must be a URL path without query, hash or whitespace.');
  }

  const segments = configuredPath.split('/').filter(Boolean);

  if (segments.length === 0 || segments.some((segment) => segment === '.' || segment === '..')) {
    throw new Error('APP_BASE_PATH must contain valid path segments.');
  }

  if (segments.some((segment) => !/^[A-Za-z0-9._~-]+$/.test(segment))) {
    throw new Error('APP_BASE_PATH contains unsupported characters.');
  }

  return `/${segments.join('/')}`;
}

const appBasePath = getConfiguredBasePath();

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  basePath: appBasePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: appBasePath,
  },
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    minimumCacheTTL: 86_400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'coverartarchive.org',
        pathname: '/release/**',
      },
      {
        protocol: 'https',
        hostname: 'coverartarchive.org',
        pathname: '/release-group/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/wikipedia/commons/thumb/**',
      },
      {
        protocol: 'https',
        hostname: 'thumb.wikimedia.org',
        pathname: '/wikipedia/commons/thumb/**',
      },
    ],
  },
};

export default withCn(nextConfig, {
  content: ['src/**/*.{js,jsx,ts,tsx}'],
  out: 'src/lib/cn-tables.ts',
});

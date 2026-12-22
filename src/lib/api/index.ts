import { localServerProvider } from './localServerProvider';
import type { UniMarketApi } from './types';

export const api: UniMarketApi = localServerProvider;
export * from './types';

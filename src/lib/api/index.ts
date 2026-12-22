import { isSupabaseConfigured } from '../supabase';
import { localServerProvider } from './localServerProvider';
import { supabaseProvider } from './supabaseProvider';
import type { UniMarketApi } from './types';

export const api: UniMarketApi = isSupabaseConfigured ? supabaseProvider : localServerProvider;
export * from './types';

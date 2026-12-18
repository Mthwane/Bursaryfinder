import type { BursaryApi } from '@bursaryfinder/shared';

declare global {
  interface Window {
    bursaryApi: BursaryApi;
    require?: unknown;
  }
}

export {};

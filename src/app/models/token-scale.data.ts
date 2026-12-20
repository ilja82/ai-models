import {TokenScale} from './ai-model.model';

/** Factors from the token counts of an older Intelligence Index run to the newest version. */
export const TOKEN_SCALES: Record<string, TokenScale> = {
  'v4.3.2': {
    input: 2.031,
    output: 0.816,
    cacheMiss: 0.538,
  },
  'v5.0.1': {
    input: 1.14,
    output: 0.975,
    cacheMiss: 0.816,
  },
  'v5.0.2': {
    input: 1.134,
    output: 0.97,
    cacheMiss: 0.895,
  },
};

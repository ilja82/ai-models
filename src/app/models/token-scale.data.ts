import {TokenScale} from './ai-model.model';

/** Factors from the token counts of an older Intelligence Index run to the newest version. */
export const TOKEN_SCALES: Record<string, TokenScale> = {
  'v4.3.2': {
    input: 1.757,
    output: 0.815,
    cacheMiss: 0.688,
  },
  'v5.0.1': {
    input: 1,
    output: 1,
    cacheMiss: 1,
  },
};

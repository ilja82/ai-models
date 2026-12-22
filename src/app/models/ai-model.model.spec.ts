import {
  AiModel,
  blendedPriceOf,
  byIntelligenceDesc,
  compareBenchmarkVersions,
  costPerRequestOf,
  effectiveCutoffDate,
  hasEstimatedScore,
  hasModalities,
  hasModelType,
  INPUT_MODALITIES,
  isBenchmarkOutdated,
  isNewModel,
  latencyOf,
  latestBenchmarkVersion,
  MODEL_TYPES,
  OUTPUT_MODALITIES,
  PRICE_BLEND,
  priceBlendLabel,
  PROVIDERS,
  releaseTimeOf,
  responseTimeOf,
  longContextFactorText,
  longContextSharesText,
  runCostOf,
  scaleRunTokens,
} from './ai-model.model';
import {testModel} from '../../testing/model-fixture';
import {buildModelTooltipLines, ESTIMATED_TIMES_TEXT, formatUsd, formatUsdTick, scoreText} from './tooltip.util';
import {AI_MODELS} from './ai-models.data';
import {TOKEN_SCALES} from './token-scale.data';
import {AI_MODEL_EFFORTS} from './ai-model-efforts.data';

const BLEND_7_2_1 = {cache: 7, input: 2, reasoning: 0, output: 1};

describe('runCostOf', () => {
  const prices = {inputCosts: 3, outputCosts: 15, cacheCosts: 0.3};
  const tokens = {inputTokensPerRun: 100, outputTokensPerRun: 10, cacheHitRate: 0.9};

  it('prices cache hits at the cache price, other input at the input price and output at the output price', () => {
    expect(runCostOf(prices, tokens)).toBeCloseTo(100 * (0.9 * 0.3 + 0.1 * 3) + 10 * 15);
  });

  it('prices all input at the input price without a cache price or without a cache hit rate', () => {
    expect(runCostOf({...prices, cacheCosts: null}, tokens)).toBeCloseTo(450);
    expect(runCostOf(prices, {...tokens, cacheHitRate: null})).toBeCloseTo(450);
  });

  it('prices the long-context shares of the run at the long-context prices', () => {
    const long = {...prices, longContextInputCosts: 15, longContextOutputCosts: 75, longContextCacheCosts: 1.5};
    const shares = {...tokens, longContextInputShare: 0.8, longContextOutputShare: 0.4};
    const input = 0.2 * (0.9 * 0.3 + 0.1 * 3) + 0.8 * (0.9 * 1.5 + 0.1 * 15);
    expect(runCostOf(long, shares)).toBeCloseTo(100 * input + 10 * (0.6 * 15 + 0.4 * 75));
  });

  it('ignores long-context shares without long-context prices, and prices are base prices without shares', () => {
    const long = {...prices, longContextInputCosts: 15, longContextOutputCosts: 75, longContextCacheCosts: 1.5};
    const shares = {...tokens, longContextInputShare: 0.8, longContextOutputShare: 0.4};
    expect(runCostOf(prices, shares)).toBeCloseTo(runCostOf(prices, tokens)!);
    expect(runCostOf(long, tokens)).toBeCloseTo(runCostOf(prices, tokens)!);
  });

  it('prices long-context cache hits at the long-context input price without a long-context cache price', () => {
    const long = {...prices, longContextInputCosts: 15, longContextOutputCosts: 75};
    const shares = {...tokens, longContextInputShare: 1, longContextOutputShare: 0};
    expect(runCostOf(long, shares)).toBeCloseTo(100 * 15 + 10 * 15);
  });

  it('gives no run cost without the token split', () => {
    expect(runCostOf(prices, {...tokens, inputTokensPerRun: null})).toBeNull();
    expect(runCostOf(prices, {...tokens, outputTokensPerRun: null})).toBeNull();
  });

  it('gives each data entry with a token split its run cost in USD', () => {
    for (const m of AI_MODELS) {
      expect(m.costsToRun).toEqual(runCostOf(m, m));
      if (m.tokensPerRun !== null) expect(m.costsToRun).not.toBeNull();
    }
  });
});

describe('scaleRunTokens', () => {
  const scale = {input: 2, output: 0.5, cacheMiss: 0.5};

  it('scales input and output tokens and the cache misses, and rounds like the data file', () => {
    const tokens = {tokensPerRun: 1010, inputTokensPerRun: 1000, outputTokensPerRun: 10.3, cacheHitRate: 0.9};
    expect(scaleRunTokens(tokens, scale)).toEqual(
      {tokensPerRun: 2005, inputTokensPerRun: 2000, outputTokensPerRun: 5.2, cacheHitRate: 0.95});
  });

  it('keeps a cache hit rate of 0 or null and token counts without a split', () => {
    const tokens = {tokensPerRun: 110, inputTokensPerRun: 100, outputTokensPerRun: 10, cacheHitRate: null};
    expect(scaleRunTokens(tokens, scale).cacheHitRate).toBeNull();
    expect(scaleRunTokens({...tokens, cacheHitRate: 0}, scale).cacheHitRate).toBe(0);
    const noSplit = {...tokens, inputTokensPerRun: null};
    expect(scaleRunTokens(noSplit, scale)).toBe(noSplit);
  });

  it('scales the token counts of each outdated data entry and of its effort levels, and of no other entry', () => {
    const latest = latestBenchmarkVersion(AI_MODELS);
    for (const m of AI_MODELS) {
      const outdated = isBenchmarkOutdated(m, latest) && m.tokensPerRun !== null;
      expect(m.tokensPerRunScaled, m.id).toBe(outdated);
      if (outdated) {
        expect(m.tokensPerRunEstimated, m.id).toBe(true);
        expect(TOKEN_SCALES[m.benchmarkVersion!], m.id).toBeDefined();
      }
    }
    expect(Object.keys(TOKEN_SCALES).every(v => latest !== null && compareBenchmarkVersions(v, latest) < 0)).toBe(true);
  });

  it('scales an effort level like its entry, so the effort line meets the model point', () => {
    for (const m of AI_MODELS.filter(x => x.tokensPerRunScaled && x.effort !== null)) {
      const current = m.efforts.find(l => l.effort === m.effort);
      if (current?.tokensPerRun == null) continue;
      expect([current.inputTokensPerRun, current.outputTokensPerRun, current.cacheHitRate], m.id)
        .toEqual([m.inputTokensPerRun, m.outputTokensPerRun, m.cacheHitRate]);
    }
  });
});

describe('costPerRequestOf', () => {
  it('divides the spend by the requests, and gives null without requests', () => {
    expect(costPerRequestOf({totalSpend: 12, totalRequests: 400})).toBeCloseTo(0.03);
    expect(costPerRequestOf({totalSpend: 12, totalRequests: 0})).toBeNull();
  });
});

describe('missing measurements', () => {
  it('gives no latency or response time if one part is missing', () => {
    expect(latencyOf(testModel())).toBe(3);
    expect(responseTimeOf(testModel())).toBe(6);
    expect(latencyOf(testModel({thinkingTime: null}))).toBeNull();
    expect(responseTimeOf(testModel({outputTime: null}))).toBeNull();
  });

  it('says "no data" in the tooltip', () => {
    const lines = buildModelTooltipLines(
      testModel({tokensPerSecond: null, outputTime: null, costsToRun: null}));
    expect(lines).toContain('★ Speed: no data');
    expect(lines).toContain('★ Response time: no data');
    expect(lines).toContain('★ Run cost: no data');
  });

  it('shows the cache read and write prices in the tooltip', () => {
    expect(buildModelTooltipLines(testModel())).toContain('Cache read: no cache, input price');
    expect(buildModelTooltipLines(testModel()).some(l => l.startsWith('Cache write'))).toBe(false);
    const cached = buildModelTooltipLines(testModel({cacheCosts: 0.1, cacheWriteCosts: 1.25}));
    expect(cached).toContain('Cache read: $0.100/M tokens');
    expect(cached).toContain('Cache write: $1.250/M tokens');
    expect(buildModelTooltipLines(testModel())).toContain(
      `★ Price: $${blendedPriceOf(testModel())!.toFixed(3)}/M tokens (blended by usage: ${priceBlendLabel()})`);
  });

  it('shows the long-context prices in the tooltip only for a model with a context price tier', () => {
    expect(buildModelTooltipLines(testModel()).some(l => l.startsWith('Over '))).toBe(false);
    const tiered = testModel({inputCosts: 0.11, outputCosts: 0.55, longContextThreshold: 100_000, longContextInputCosts: 0.55, longContextOutputCosts: 2.75,
      longContextCacheCosts: 0.055, longContextCacheWriteCosts: 0.6875});
    expect(buildModelTooltipLines(tiered)).toContain(
      'Over 100K prompt tokens (5×): $0.550 in, $2.750 out, $0.055 cache read per 1M tokens');
    expect(buildModelTooltipLines(tiered).some(l => l.startsWith('Index run:'))).toBe(false);
    const run = buildModelTooltipLines({...tiered, longContextInputShare: 0.965, longContextOutputShare: 0.455});
    expect(run).toContain('Index run: 97% of the input and 46% of the output tokens at the long-context prices '
      + '(over 100K prompt tokens, 5×)');
  });

  it('names one long-context factor, or one for input and one for output if they differ', () => {
    const prices = {inputCosts: 0.11, outputCosts: 0.55, longContextThreshold: 100_000, longContextInputCosts: 0.55,
      longContextOutputCosts: 2.75, longContextCacheCosts: null};
    expect(longContextFactorText(prices)).toBe('5×');
    expect(longContextFactorText({...prices, longContextOutputCosts: 0.825})).toBe('5× in, 1.5× out');
    expect(longContextFactorText({...prices, longContextInputCosts: null})).toBeNull();
    expect(longContextFactorText({...prices, inputCosts: null})).toBeNull();
    expect(longContextSharesText({...prices, longContextInputShare: 0.5, longContextOutputShare: null})).toBeNull();
  });

  it('gives a long-context share only with long-context prices, and each share is between 0 and 1', () => {
    for (const m of AI_MODELS) {
      for (const run of [m, ...m.efforts]) {
        for (const share of [run.longContextInputShare, run.longContextOutputShare]) {
          if (share == null) continue;
          expect(m.longContextInputCosts, m.id).not.toBeNull();
          expect(m.longContextInputCosts, m.id).toBeDefined();
          expect(share, m.id).toBeGreaterThanOrEqual(0);
          expect(share, m.id).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('shows the run cost, the token split and the cost per request in the tooltip', () => {
    const m = testModel({costsToRun: 207, cacheHitRate: 0.9, totalSpend: 12, totalRequests: 400});
    const lines = buildModelTooltipLines(m);
    expect(lines).toContain('★ Run cost: $207.00 per index run');
    expect(lines).toContain('Tokens per run: 100M (in: 90M, out: 10M, 90% cache hits)');
    expect(lines).toContain('Cost per request: $0.03 (LiteLLM, 400 requests)');
    expect(buildModelTooltipLines(testModel()).some(l => l.startsWith('Cost per request'))).toBe(false);
  });

  it('marks estimated token counts in the tooltip', () => {
    const lines = buildModelTooltipLines(testModel({tokensPerRunEstimated: true}));
    expect(lines).toContain('★ Run cost: $10.00 per index run (estimated tokens)');
    expect(lines).toContain('Tokens per run: 100M (in: 90M, out: 10M) estimated');
  });

  it('formats small USD values with two significant digits', () => {
    expect(formatUsd(0.000234)).toBe('$0.00023');
    expect(formatUsd(0.0135)).toBe('$0.01');
    expect(formatUsd(12.345)).toBe('$12.35');
    expect(formatUsd(0)).toBe('$0.00');
  });

  it('shows the overall intelligence in the tooltip', () => {
    expect(buildModelTooltipLines(testModel())).toContain('★ Overall Intelligence: 40');
  });

  it('names token counts scaled from an older index run in the tooltip', () => {
    const old = testModel({benchmarkVersion: 'v4.3.2', tokensPerRunEstimated: true, tokensPerRunScaled: true});
    expect(buildModelTooltipLines(old, 'v5.0')).toContain(
      'Tokens per run: 100M (in: 90M, out: 10M) estimated for v5.0 from the v4.3.2 run');
    expect(buildModelTooltipLines(testModel({tokensPerRunEstimated: true}), 'v5.0')).toContain(
      'Tokens per run: 100M (in: 90M, out: 10M) estimated');
  });

  it('names an estimated score and estimated speed or times in the tooltip', () => {
    const old = testModel({benchmarkVersion: 'v4.3.2', overallIntelligence: 31.2, intelligenceEstimatedFrom: 43.6});
    const lines = buildModelTooltipLines(old, 'v5.0');
    expect(lines).toContain('★ Overall Intelligence: ~31.2 (estimated for v5.0 from the v4.3.2 score 43.6)');
    expect(lines).not.toContain(ESTIMATED_TIMES_TEXT);
    expect(buildModelTooltipLines(old)).toContain('★ Overall Intelligence: ~31.2 (estimated from the v4.3.2 score 43.6)');
    expect(buildModelTooltipLines(testModel({timesEstimated: true}), 'v5.0')).toContain(
      'Speed or times estimated: converted from the artificialanalysis.ai measurement before 2026-11-04');
    const current = buildModelTooltipLines(testModel(), 'v5.0');
    expect(current).toContain('★ Overall Intelligence: 40');
    expect(current).not.toContain(ESTIMATED_TIMES_TEXT);
  });

  it('marks an estimated score with ~ and keeps a missing score as a fallback text', () => {
    expect(scoreText(testModel({overallIntelligence: 31.2, intelligenceEstimatedFrom: 43.6}))).toBe('~31.2');
    expect(scoreText(testModel({overallIntelligence: 31.2}))).toBe('31.2');
    expect(scoreText(testModel({overallIntelligence: null}), '—')).toBe('—');
    expect(hasEstimatedScore(testModel({intelligenceEstimatedFrom: 0}))).toBe(true);
    expect(hasEstimatedScore(testModel())).toBe(false);
  });
});

describe('benchmark versions', () => {
  it('orders versions by their numbers', () => {
    expect(compareBenchmarkVersions('v4.3.2', 'v5.0')).toBeLessThan(0);
    expect(compareBenchmarkVersions('v5.10', 'v5.9')).toBeGreaterThan(0);
    expect(compareBenchmarkVersions('v5', 'v5.0')).toBe(0);
  });

  it('finds the newest version and marks the older ones as outdated', () => {
    const models = [{benchmarkVersion: 'v4.3.2'}, {benchmarkVersion: null}, {benchmarkVersion: 'v5.0'}];
    expect(latestBenchmarkVersion(models)).toBe('v5.0');
    expect(latestBenchmarkVersion([{benchmarkVersion: null}])).toBeNull();
    expect(models.map(m => isBenchmarkOutdated(m, 'v5.0'))).toEqual([true, false, false]);
    expect(isBenchmarkOutdated({benchmarkVersion: 'v4.3.2'}, null)).toBe(false);
  });

  it('gives each data entry with a score a benchmark version and each entry without a score none', () => {
    for (const m of AI_MODELS) {
      if (m.overallIntelligence === null) expect(m.benchmarkVersion, m.id).toBeNull();
      else expect(m.benchmarkVersion, m.id).toMatch(/^v\d+(\.\d+)*$/);
    }
  });

  it('marks estimated speed or times only on data entries and effort levels with a speed or a time', () => {
    const timed = (v: Pick<AiModel, 'tokensPerSecond' | 'inputProcessingTime' | 'thinkingTime' | 'outputTime'>) =>
      [v.tokensPerSecond, v.inputProcessingTime, v.thinkingTime, v.outputTime].some(x => x !== null);
    for (const m of AI_MODELS) {
      if (m.timesEstimated) expect(timed(m), m.id).toBe(true);
      m.efforts.forEach((level, i) => {
        expect(level.timesEstimated, `${m.id} ${level.effort}`).toBe(AI_MODEL_EFFORTS[m.id].levels[i].timesEstimated);
        if (level.timesEstimated) expect(timed(level), `${m.id} ${level.effort}`).toBe(true);
      });
    }
  });

  it('gives each data entry and effort level with a time all three times, so it has a response time', () => {
    type Timed = Pick<AiModel, 'inputProcessingTime' | 'thinkingTime' | 'outputTime'>;
    const levels: {name: string, v: Timed}[] = AI_MODELS.flatMap(m => [{name: m.id, v: m},
      ...m.efforts.map(level => ({name: `${m.id} ${level.effort}`, v: level}))]);
    for (const {name, v} of levels) {
      const times = [v.inputProcessingTime, v.thinkingTime, v.outputTime];
      if (times.some(x => x !== null)) expect(responseTimeOf(v), name).not.toBeNull();
    }
    expect(levels.some(({v}) => responseTimeOf(v) !== null)).toBe(true);
  });

  it('estimates the score of each outdated data entry and of its effort levels, and of no other entry', () => {
    const latest = latestBenchmarkVersion(AI_MODELS);
    for (const m of AI_MODELS) {
      const outdated = isBenchmarkOutdated(m, latest) && m.overallIntelligence !== null;
      expect(hasEstimatedScore(m), m.id).toBe(outdated);
      for (const level of m.efforts) expect(hasEstimatedScore(level), `${m.id} ${level.effort}`).toBe(outdated);
    }
  });
});

describe('blendedPriceOf', () => {
  it('blends cache, input and output price by the weights', () => {
    expect(blendedPriceOf(testModel({inputCosts: 3, outputCosts: 15, cacheCosts: 0.3}), BLEND_7_2_1)).toBeCloseTo(2.31);
  });

  it('uses the input price for cached tokens without a cache price', () => {
    expect(blendedPriceOf(testModel({inputCosts: 3, outputCosts: 15, cacheCosts: null}), BLEND_7_2_1)).toBeCloseTo(4.2);
  });

  it('uses the usage blend by default', () => {
    const m = testModel({inputCosts: 3, outputCosts: 15, cacheCosts: 0.3});
    expect(blendedPriceOf(m)).toBeCloseTo(blendedPriceOf(m, PRICE_BLEND)!);
    expect(priceBlendLabel(BLEND_7_2_1)).toBe('7% cache, 2% input, 1% output');
  });

  it('gives a non-reasoning model the same price, because the reasoning weight is 0', () => {
    const m = testModel({inputCosts: 3, outputCosts: 15, cacheCosts: 0.3});
    expect(blendedPriceOf({...m, reasoning: false})).toBeCloseTo(blendedPriceOf(m)!);
  });
});

describe('hasModalities', () => {
  const vision = testModel({inputModalities: ['text', 'image'], outputModalities: ['text']});

  it('needs every asked input and output modality', () => {
    expect(hasModalities(vision, ['image'], [])).toBe(true);
    expect(hasModalities(vision, ['image', 'audio'], [])).toBe(false);
    expect(hasModalities(vision, [], ['text'])).toBe(true);
    expect(hasModalities(vision, ['text'], ['embedding'])).toBe(false);
  });

  it('matches every model without a filter', () => {
    expect(hasModalities(vision, [], [])).toBe(true);
  });
});

describe('modalities of the data entries', () => {
  it('gives each entry known input and output modalities in filter order', () => {
    for (const m of AI_MODELS) {
      expect(m.inputModalities.length, m.id).toBeGreaterThan(0);
      expect(m.outputModalities.length, m.id).toBeGreaterThan(0);
      expect(m.inputModalities, m.id).toEqual(INPUT_MODALITIES.filter(x => m.inputModalities.includes(x)));
      expect(m.outputModalities, m.id).toEqual(OUTPUT_MODALITIES.filter(x => m.outputModalities.includes(x)));
    }
  });
});

describe('hasModelType', () => {
  it('needs one of the asked types and matches every model without a filter', () => {
    const clef = testModel({modelType: 'decision'});
    expect(hasModelType(clef, [])).toBe(true);
    expect(hasModelType(clef, ['chat', 'decision'])).toBe(true);
    expect(hasModelType(clef, ['chat'])).toBe(false);
  });
});

describe('model types and quantization of the data entries', () => {
  it('gives each entry a known model type that fits its outputs', () => {
    for (const m of AI_MODELS) {
      expect(MODEL_TYPES, m.id).toContain(m.modelType);
      if (m.outputModalities.includes('embedding')) expect(m.modelType, m.id).toBe('embedding');
      if (m.outputModalities.includes('rerank')) expect(m.modelType, m.id).toBe('rerank');
      const voice = m.inputModalities.includes('audio') && m.outputModalities.includes('audio');
      expect(m.modelType === 'voice', m.id).toBe(voice);
    }
  });

  it('has the tensorx.ai decision models without benchmark', () => {
    const decision = AI_MODELS.filter(m => m.modelType === 'decision');
    expect(decision.map(m => m.id).sort()).toEqual(['clef', 'clef-2', 'clef-flash', 'nemotron-3.5-decision-8B']);
    for (const m of decision) {
      expect(m.provider, m.id).toBe('tensorx');
      expect(m.overallIntelligence, m.id).toBeNull();
    }
  });

  it('gives each local entry Q4 and each named quantization in upper case', () => {
    for (const m of AI_MODELS) {
      if (m.localModel) expect(m.quantization, m.id).toBe('Q4');
      if (m.quantization !== null) expect(m.quantization, m.id).toMatch(/^[A-Z0-9]+$/);
      if (m.provider === 'bedrock') expect(m.quantization, m.id).toBeNull();
    }
  });
});

describe('providers of the data entries', () => {
  it('gives each API entry a provider and no local entry one', () => {
    for (const m of AI_MODELS) {
      if (m.localModel) expect(m.provider, m.id).toBeNull();
      else expect(PROVIDERS, m.id).toContain(m.provider);
    }
  });

  it('names the provider of the deprecation text', () => {
    for (const m of AI_MODELS) {
      if (m.deprecationInfo.includes('Offered by AWS Bedrock')) expect(m.provider, m.id).toBe('bedrock');
      if (m.deprecationInfo.includes('Offered by tensorx.ai')) expect(m.provider, m.id).toBe('tensorx');
    }
  });

  it('keeps only the selected API models active', () => {
    const active = AI_MODELS.filter(m => !m.localModel && !m.deprecated && m.provider !== 'mistral').map(m => m.id).sort();
    expect(active).toEqual([
      'claude-haiku-5.5', 'claude-opus-5.5', 'claude-sonnet-5.5', 'deepseek-v4.1-flash-1214',
      'glm-5.3', 'glm-5.3-flash', 'kimi-k3.1-pro',
    ]);
  });

  it('has the Mistral models of every type, the one that Mistral deprecated deprecated', () => {
    const mistral = AI_MODELS.filter(m => m.provider === 'mistral');
    expect(new Set(mistral.map(m => m.modelType))).toEqual(new Set(['chat', 'embedding', 'transcription', 'speech']));
    expect(mistral.filter(m => m.deprecated).map(m => m.id)).toEqual(['mistral-medium-3-5-eu']);
    for (const m of mistral) expect(m.localModel, m.id).toBe(false);
  });

  it('gives each deprecated entry a deprecation text', () => {
    for (const m of AI_MODELS.filter(m => m.deprecated)) expect(m.deprecationInfo, m.id).not.toBe('');
  });
});

describe('tooltip modalities', () => {
  it('names the input and output modalities', () => {
    const lines = buildModelTooltipLines(testModel({inputModalities: ['text', 'image'], outputModalities: ['text']}));
    expect(lines).toContain('Modalities: Text, Image → Text');
  });

  it('names the model type, the hosting and the quantization if known', () => {
    const lines = buildModelTooltipLines(testModel({modelType: 'decision', quantization: 'BF16'}));
    expect(lines).toContain('Model type: Decision');
    expect(lines).toContain('Hosting: API');
    expect(lines).toContain('Quantization: BF16');
    expect(buildModelTooltipLines(testModel()).some(l => l.startsWith('Quantization'))).toBe(false);
  });
});

describe('models without benchmark or price', () => {
  const embed = testModel({
    overallIntelligence: null, inputCosts: 0.1, outputCosts: null, maxOutputTokens: null, contextWindow: null,
    maxInputTokens: null, releaseDate: null, outputModalities: ['embedding'],
  });

  it('gives no blended price and no run cost without both prices', () => {
    expect(blendedPriceOf(embed)).toBeNull();
    expect(blendedPriceOf({...embed, inputCosts: null, outputCosts: 2})).toBeNull();
    expect(runCostOf(embed, {inputTokensPerRun: 1, outputTokensPerRun: 1, cacheHitRate: null})).toBeNull();
  });

  it('sorts models without a score last', () => {
    const ids = [embed, testModel({id: 'a', overallIntelligence: 10}), testModel({id: 'b', overallIntelligence: 30})]
      .sort(byIntelligenceDesc).map(m => m.id);
    expect(ids).toEqual(['b', 'a', 'lorem-1']);
  });

  it('has no release time and no estimated cutoff without a release date', () => {
    expect(releaseTimeOf(embed)).toBeNull();
    expect(effectiveCutoffDate(embed)).toBe('unknown');
  });

  it('names each missing value in the tooltip', () => {
    const lines = buildModelTooltipLines(embed);
    for (const line of ['★ Overall Intelligence: no data', '★ Price: no data', '★ Release: no data', 'Input: $0.100/M tokens',
      'Output: no data', 'Context: no data', 'Max Out: no data', 'Modalities: Text → Embedding']) {
      expect(lines).toContain(line);
    }
    expect(buildModelTooltipLines({...embed, contextWindow: 512})).toContain('Context: 512 tokens');
  });
});

describe('data entries without token output', () => {
  it('give embedding and rerank models no output limit and no output price', () => {
    const tokenFree = AI_MODELS.filter(m => m.outputModalities.every(x => x === 'embedding' || x === 'rerank'));
    expect(tokenFree.length).toBeGreaterThan(0);
    for (const m of tokenFree) {
      expect(m.maxOutputTokens, m.id).toBeNull();
      expect(m.outputCosts, m.id).toBeNull();
      expect(m.overallIntelligence, m.id).toBeNull();
    }
  });
});

describe('formatUsdTick', () => {
  it('gives each power-of-two tick of the log price axis its own label', () => {
    const labels = [3, 2, 1, 0, -1, -2, -3, -4, -8, -9, -10].map(e => formatUsdTick(2 ** e));
    expect(labels).toEqual(['$8.00', '$4.00', '$2.00', '$1.00', '$0.50', '$0.25', '$0.125', '$0.0625', '$0.00391',
      '$0.00195', '$0.000977']);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('shows whole dollars from $100 and $0.00 for zero', () => {
    expect(formatUsdTick(4096)).toBe('$4096');
    expect(formatUsdTick(0)).toBe('$0.00');
  });
});

describe('isNewModel', () => {
  const today = new Date(2026, 9, 26);

  it('is true for a release less than 3 months ago', () => {
    expect(isNewModel({releaseDate: '2026-10-19'}, today)).toBe(true);
    expect(isNewModel({releaseDate: '2026-07-27'}, today)).toBe(true);
  });

  it('is false for an older or unknown release', () => {
    expect(isNewModel({releaseDate: '2026-07-26'}, today)).toBe(false);
    expect(isNewModel({releaseDate: '2025-10-30'}, today)).toBe(false);
    expect(isNewModel({releaseDate: null}, today)).toBe(false);
  });
});

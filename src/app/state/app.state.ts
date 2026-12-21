import {computed, effect, Injectable, signal} from '@angular/core';
import {
  AiModel,
  hasModalities,
  hasModelType,
  INPUT_MODALITIES,
  InputModality,
  isNewModel,
  latestBenchmarkVersion,
  MODEL_TYPES,
  ModelType,
  OUTPUT_MODALITIES,
  OutputModality,
  Provider,
  PROVIDER_LABELS,
  PROVIDERS,
} from '../models/ai-model.model';
import {AI_MODELS} from '../models/ai-models.data';
import {AXIS_FIELD_KEYS, AxisField, BarMetric, PLOT_TYPE_KEYS, PlotType, ViewTab} from '../models/view-types';
import {
  DEFAULT_HIDDEN_PROVIDERS,
  DEFAULT_MODEL_TYPES,
  DEFAULT_PLOT_TYPE,
  parseHash,
  SCATTER3D_DEFAULTS,
  serializeHash,
} from './url-sync';
import {otherEffortVariants} from '../models/effort.util';
import {paretoIds} from '../models/pareto.util';

const KEY = (k: string) => `ai-models.${k}`;
const HIDDEN_PROVIDERS_KEY = 'hiddenProviders.v2';

/** Which deprecated models the sidebar lists: none, only the new ones, or all. */
export type DeprecatedMode = 'none' | 'new' | 'all';

@Injectable({ providedIn: 'root' })
export class AppState {
  readonly allModels = signal<AiModel[]>(AI_MODELS);
  readonly disabledModelIds = signal<Set<string>>(this.loadIdSet('disabledIds'));
  /** Deprecated models that the user turned on one by one. */
  readonly pickedDeprecatedIds = signal<Set<string>>(this.loadIdSet('pickedDeprecatedIds'));
  readonly modelSearch = signal('');
  readonly today = signal(new Date());

  readonly showAPI = signal(this.loadBool('showAPI', true));
  readonly showLocal = signal(this.loadBool('showLocal', false));
  readonly maxVram = signal<number | null>(this.loadMaxVram());
  readonly showOnlyPareto = signal(this.loadBool('showOnlyPareto', false));
  readonly showDeprecated = signal(this.loadBool('showDeprecated', false));
  readonly showNewModels = signal(this.loadBool('showNewModels', false));
  readonly hiddenProviders = signal<Provider[]>(this.loadList(HIDDEN_PROVIDERS_KEY, PROVIDERS, DEFAULT_HIDDEN_PROVIDERS));
  readonly barGroupByModel = signal(this.loadBool('barGroupByModel', true));
  readonly inputModalities = signal<InputModality[]>(this.loadList('inputModalities', INPUT_MODALITIES));
  readonly outputModalities = signal<OutputModality[]>(this.loadList('outputModalities', OUTPUT_MODALITIES));
  readonly modelTypes = signal<ModelType[]>(this.loadList('modelTypes', MODEL_TYPES, DEFAULT_MODEL_TYPES));
  readonly logScaleX = signal(this.loadBool('logScaleX', true));
  readonly logScale3d = signal(this.loadBool('logScale3d', SCATTER3D_DEFAULTS.log));

  readonly activeTab = signal<ViewTab>(this.loadStr('activeTab', 'scatter') as ViewTab);
  readonly barMetric = signal<BarMetric>(this.loadStr('barMetric', 'intelligence') as BarMetric);
  readonly plotType = signal<PlotType>(this.loadPlotType());
  readonly scatter3dX = signal<AxisField>(this.loadAxis('scatter3d.x', SCATTER3D_DEFAULTS.x));
  readonly scatter3dY = signal<AxisField>(this.loadAxis('scatter3d.y', SCATTER3D_DEFAULTS.y));
  readonly scatter3dZ = signal<AxisField>(this.loadAxis('scatter3d.z', SCATTER3D_DEFAULTS.z));

  // While true, the localStorage effects skip their writes.
  private hydrating = true;

  constructor() {
    effect(() => {
      const v = this.maxVram();
      if (this.hydrating) return;
      localStorage.setItem(KEY('maxVram'), v === null ? '' : String(v));
    });
    effect(() => {
      const v = this.showAPI();
      if (this.hydrating) return;
      localStorage.setItem(KEY('showAPI'), String(v));
    });
    effect(() => {
      const v = this.showLocal();
      if (this.hydrating) return;
      localStorage.setItem(KEY('showLocal'), String(v));
    });
    effect(() => {
      const v = this.showOnlyPareto();
      if (this.hydrating) return;
      localStorage.setItem(KEY('showOnlyPareto'), String(v));
    });
    effect(() => {
      const v = this.showDeprecated();
      if (this.hydrating) return;
      localStorage.setItem(KEY('showDeprecated'), String(v));
    });
    effect(() => {
      const v = this.showNewModels();
      if (this.hydrating) return;
      localStorage.setItem(KEY('showNewModels'), String(v));
    });
    effect(() => {
      const v = this.hiddenProviders();
      if (this.hydrating) return;
      localStorage.setItem(KEY(HIDDEN_PROVIDERS_KEY), JSON.stringify(v));
    });
    effect(() => {
      const v = this.barGroupByModel();
      if (this.hydrating) return;
      localStorage.setItem(KEY('barGroupByModel'), String(v));
    });
    effect(() => {
      const v = this.inputModalities();
      if (this.hydrating) return;
      localStorage.setItem(KEY('inputModalities'), JSON.stringify(v));
    });
    effect(() => {
      const v = this.outputModalities();
      if (this.hydrating) return;
      localStorage.setItem(KEY('outputModalities'), JSON.stringify(v));
    });
    effect(() => {
      const v = this.modelTypes();
      if (this.hydrating) return;
      localStorage.setItem(KEY('modelTypes'), JSON.stringify(v));
    });
    effect(() => {
      const v = this.logScaleX();
      if (this.hydrating) return;
      localStorage.setItem(KEY('logScaleX'), String(v));
    });
    effect(() => {
      const v = this.logScale3d();
      if (this.hydrating) return;
      localStorage.setItem(KEY('logScale3d'), String(v));
    });
    effect(() => {
      const v = this.disabledModelIds();
      if (this.hydrating) return;
      localStorage.setItem(KEY('disabledIds'), JSON.stringify([...v]));
    });
    effect(() => {
      const v = this.pickedDeprecatedIds();
      if (this.hydrating) return;
      localStorage.setItem(KEY('pickedDeprecatedIds'), JSON.stringify([...v]));
    });
    effect(() => {
      const v = this.activeTab();
      if (this.hydrating) return;
      localStorage.setItem(KEY('activeTab'), v);
    });
    effect(() => {
      const v = this.barMetric();
      if (this.hydrating) return;
      localStorage.setItem(KEY('barMetric'), v);
    });
    effect(() => {
      const v = this.plotType();
      if (this.hydrating) return;
      localStorage.setItem(KEY('plotType'), v);
    });
    effect(() => {
      const v = this.scatter3dX();
      if (this.hydrating) return;
      localStorage.setItem(KEY('scatter3d.x'), v);
    });
    effect(() => {
      const v = this.scatter3dY();
      if (this.hydrating) return;
      localStorage.setItem(KEY('scatter3d.y'), v);
    });
    effect(() => {
      const v = this.scatter3dZ();
      if (this.hydrating) return;
      localStorage.setItem(KEY('scatter3d.z'), v);
    });

    // URL writeback. It has no hydrating guard on purpose.
    effect(() => {
      const hash = serializeHash({
        view: this.activeTab(),
        barMetric: this.barMetric(),
        plotType: this.plotType(),
        scatter3dX: this.scatter3dX(),
        scatter3dY: this.scatter3dY(),
        scatter3dZ: this.scatter3dZ(),
        showAPI: this.showAPI(),
        showLocal: this.showLocal(),
        showDeprecated: this.showDeprecated(),
        showNewModels: this.showNewModels(),
        hiddenProviders: this.hiddenProviders(),
        groupByModel: this.barGroupByModel(),
        logScaleX: this.logScaleX(),
        logScale3d: this.logScale3d(),
        onlyPareto: this.showOnlyPareto(),
        inputModalities: this.inputModalities(),
        outputModalities: this.outputModalities(),
        modelTypes: this.modelTypes(),
      });
      if (typeof window === 'undefined') return;
      if (window.location.hash !== hash) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
      }
    });

    if (typeof window !== 'undefined') {
      this.applyUrlState(window.location.hash);
      window.addEventListener('popstate', () => {
        this.hydrating = true;
        this.applyUrlState(window.location.hash);
        setTimeout(() => {
          this.hydrating = false;
        }, 0);
      });
    }

    setTimeout(() => {
      this.hydrating = false;
    }, 0);
  }

  private applyUrlState(hash: string): void {
    const parsed = parseHash(hash);
    if (!parsed) return;
    // Missing fields fall back to defaults, not to persisted values.
    this.activeTab.set(parsed.view);
    this.barMetric.set(parsed.barMetric ?? 'intelligence');
    this.plotType.set(parsed.plotType ?? DEFAULT_PLOT_TYPE);
    this.scatter3dX.set(parsed.scatter3dX ?? SCATTER3D_DEFAULTS.x);
    this.scatter3dY.set(parsed.scatter3dY ?? SCATTER3D_DEFAULTS.y);
    this.scatter3dZ.set(parsed.scatter3dZ ?? SCATTER3D_DEFAULTS.z);
    this.showAPI.set(parsed.showAPI ?? true);
    this.showLocal.set(parsed.showLocal ?? false);
    this.showDeprecated.set(parsed.showDeprecated ?? false);
    this.showNewModels.set(parsed.showNewModels ?? false);
    this.hiddenProviders.set(parsed.hiddenProviders ?? [...DEFAULT_HIDDEN_PROVIDERS]);
    this.barGroupByModel.set(parsed.groupByModel ?? true);
    this.logScaleX.set(parsed.logScaleX ?? true);
    this.logScale3d.set(parsed.logScale3d ?? SCATTER3D_DEFAULTS.log);
    this.showOnlyPareto.set(parsed.onlyPareto ?? false);
    this.inputModalities.set(parsed.inputModalities ?? []);
    this.outputModalities.set(parsed.outputModalities ?? []);
    this.modelTypes.set(parsed.modelTypes ?? [...DEFAULT_MODEL_TYPES]);
  }

  private loadStr(key: string, fallback: string): string {
    return localStorage.getItem(KEY(key)) ?? fallback;
  }

  private loadPlotType(): PlotType {
    const v = localStorage.getItem(KEY('plotType'));
    return (PLOT_TYPE_KEYS as readonly string[]).includes(v ?? '') ? v as PlotType : DEFAULT_PLOT_TYPE;
  }

  private loadAxis(key: string, fallback: AxisField): AxisField {
    const v = localStorage.getItem(KEY(key));
    return (AXIS_FIELD_KEYS as readonly string[]).includes(v ?? '') ? v as AxisField : fallback;
  }

  /** The stored list in the order of `known`; `fallback` if nothing is stored or the stored value is broken. */
  private loadList<T extends string>(key: string, known: readonly T[], fallback: readonly T[] = []): T[] {
    try {
      const raw = localStorage.getItem(KEY(key));
      const stored = raw === null ? null : JSON.parse(raw) as unknown;
      return Array.isArray(stored) ? known.filter(m => stored.includes(m)) : [...fallback];
    } catch {
      return [...fallback];
    }
  }

  private loadBool(key: string, fallback: boolean): boolean {
    const v = localStorage.getItem(KEY(key));
    return v === null ? fallback : v === 'true';
  }

  private loadMaxVram(): number | null {
    const stored = localStorage.getItem(KEY('maxVram'));
    if (stored === null) return 32;
    if (stored === '') return null;
    const num = parseFloat(stored);
    return isNaN(num) ? 32 : num;
  }

  private loadIdSet(key: string): Set<string> {
    try {
      const stored = localStorage.getItem(KEY(key));
      if (!stored) return new Set();
      return new Set(JSON.parse(stored) as string[]);
    } catch {
      return new Set();
    }
  }

  /** The models that pass the availability, VRAM and provider filters, deprecated or not. The model search looks here. */
  readonly candidateModels = computed(() => {
    const showAPI = this.showAPI();
    const showLocal = this.showLocal();
    const maxVram = this.maxVram();
    const hiddenProviders = this.hiddenProviders();

    return this.allModels().filter(m => {
      if (m.provider !== null && hiddenProviders.includes(m.provider)) return false;
      if (!showAPI && !m.localModel) return false;
      if (!showLocal && m.localModel) return false;
      if (maxVram !== null && m.localModel && m.minVramRequirement > maxVram) return false;
      return true;
    });
  });

  readonly deprecatedMode = computed<DeprecatedMode>(() =>
    this.showDeprecated() ? 'all' : this.showNewModels() ? 'new' : 'none');

  /** True if "Show deprecated" or "Show new" lists the deprecated model, without a single pick. */
  readonly shownByToggle = computed(() => {
    const showDeprecated = this.showDeprecated();
    const showNewModels = this.showNewModels();
    const today = this.today();
    return (m: AiModel) => showDeprecated || (showNewModels && isNewModel(m, today));
  });

  /** True if the model was released in the last NEW_MODEL_MONTHS months. */
  readonly isNew = computed(() => {
    const today = this.today();
    return (m: AiModel) => isNewModel(m, today);
  });

  /** The newest Intelligence Index version among all models. */
  readonly latestBenchmarkVersion = computed(() => latestBenchmarkVersion(this.allModels()));

  /** True if the model is in the sidebar list without a search. */
  readonly isListed = computed(() => {
    const shownByToggle = this.shownByToggle();
    const picked = this.pickedDeprecatedIds();
    return (m: AiModel) => !m.deprecated || picked.has(m.id) || shownByToggle(m);
  });

  /** The models that pass every filter except the modality and model type filters, so the chips can count their matches. */
  readonly modalityPool = computed(() => this.candidateModels().filter(this.isListed()));

  /** True if the model passes the modality and the model type filter. */
  readonly matchesKind = computed(() => {
    const inputs = this.inputModalities();
    const outputs = this.outputModalities();
    const types = this.modelTypes();
    return (m: AiModel) => hasModelType(m, types) && hasModalities(m, inputs, outputs);
  });

  /** The models whose name or id contains the search text, deprecated ones included, or null without a search. */
  readonly searchResults = computed(() => {
    const query = this.modelSearch().trim().toLowerCase();
    if (!query) return null;
    const matchesKind = this.matchesKind();
    return this.candidateModels().filter(m => matchesKind(m)
      && [m.publicName, m.modelName, m.id].some(name => name.toLowerCase().includes(query)));
  });

  /** True if the model is listed and not turned off. */
  readonly isActive = computed(() => {
    const isListed = this.isListed();
    const disabled = this.disabledModelIds();
    return (m: AiModel) => isListed(m) && !disabled.has(m.id);
  });

  readonly availableModels = computed(() => this.modalityPool().filter(this.matchesKind()));

  readonly filteredModels = computed(() => {
    const disabled = this.disabledModelIds();
    return this.availableModels().filter(m => !disabled.has(m.id));
  });

  /** The reasons why a filter hides the model; empty if the model is in `filteredModels`. */
  readonly hiddenReasons = computed(() => {
    const showAPI = this.showAPI();
    const showLocal = this.showLocal();
    const maxVram = this.maxVram();
    const hiddenProviders = this.hiddenProviders();
    const isListed = this.isListed();
    const inputs = this.inputModalities();
    const outputs = this.outputModalities();
    const types = this.modelTypes();
    const disabled = this.disabledModelIds();
    return (m: AiModel): string[] => {
      const reasons: string[] = [];
      if (m.provider !== null && hiddenProviders.includes(m.provider)) reasons.push(`${PROVIDER_LABELS[m.provider]} hidden`);
      if (!showAPI && !m.localModel) reasons.push('API models hidden');
      if (!showLocal && m.localModel) reasons.push('Local models hidden');
      if (maxVram !== null && m.localModel && m.minVramRequirement > maxVram) reasons.push(`Needs ${m.minVramRequirement} GB VRAM`);
      if (!isListed(m)) reasons.push('Deprecated');
      if (!hasModelType(m, types)) reasons.push('Model type filter');
      if (!hasModalities(m, inputs, outputs)) reasons.push('Modality filter');
      if (disabled.has(m.id)) reasons.push('Turned off');
      return reasons;
    };
  });

  /** The shown models, deprecated ones included, plus their other effort levels; they compete for the run-cost Pareto set and the best balanced badge. */
  readonly paretoCandidates = computed(() => {
    const models = this.filteredModels();
    return models.concat(models.flatMap(otherEffortVariants));
  });

  /** Pareto set on the run cost, for the table. Effort levels have the id `<model id>@<effort>`. */
  readonly usefulModelIds = computed(() => paretoIds(this.paretoCandidates(), [
    {get: m => m.overallIntelligence, higherIsBetter: true},
    {get: m => m.costsToRun, higherIsBetter: false},
  ]));

  toggleInputModality(modality: InputModality): void {
    this.inputModalities.update(list => toggled(INPUT_MODALITIES, list, modality));
  }

  toggleOutputModality(modality: OutputModality): void {
    this.outputModalities.update(list => toggled(OUTPUT_MODALITIES, list, modality));
  }

  toggleModelType(type: ModelType): void {
    this.modelTypes.update(list => toggled(MODEL_TYPES, list, type));
  }

  clearModelTypes(): void {
    this.modelTypes.set([]);
  }

  toggleProvider(provider: Provider): void {
    this.hiddenProviders.update(list => toggled(PROVIDERS, list, provider));
  }

  clearModalities(): void {
    this.inputModalities.set([]);
    this.outputModalities.set([]);
  }

  /** Sets the deprecated mode and turns on each model that the mode lists now and did not list before. */
  setDeprecatedMode(mode: DeprecatedMode): void {
    const wasListed = this.isListed();
    this.showDeprecated.set(mode === 'all');
    this.showNewModels.set(mode === 'new');
    const isListed = this.isListed();
    const added = this.allModels().filter(m => !wasListed(m) && isListed(m)).map(m => m.id);
    this.disabledModelIds.update(set => {
      const next = new Set(set);
      added.forEach(id => next.delete(id));
      return next;
    });
  }

  /** Turns every model on or off and clears the single picks of deprecated models. */
  setAllModelsActive(active: boolean): void {
    this.pickedDeprecatedIds.set(new Set());
    this.disabledModelIds.set(active ? new Set() : new Set(this.allModels().map(m => m.id)));
  }

  /** Turns a model on or off. A deprecated model that no toggle lists is picked or unpicked one by one. */
  toggleModel(id: string): void {
    const model = this.allModels().find(m => m.id === id);
    if (model?.deprecated && !this.shownByToggle()(model)) {
      this.pickedDeprecatedIds.update(set => toggledId(set, id));
      this.disabledModelIds.update(set => set.has(id) ? toggledId(set, id) : set);
      return;
    }
    this.disabledModelIds.update(set => toggledId(set, id));
  }
}

function toggledId(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

function toggled<T extends string>(order: readonly T[], list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter(x => x !== item) : order.filter(x => x === item || list.includes(x));
}

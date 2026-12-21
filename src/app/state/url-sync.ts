import {
  INPUT_MODALITIES,
  InputModality,
  MODEL_TYPES,
  ModelType,
  OUTPUT_MODALITIES,
  OutputModality,
  Provider,
  PROVIDERS,
} from '../models/ai-model.model';
import {AXIS_FIELD_KEYS, AxisField, BAR_METRIC_KEYS, BarMetric, PLOT_TYPE_KEYS, PlotType, VIEW_TABS, ViewTab,} from '../models/view-types';

export const SCATTER3D_DEFAULTS: { x: AxisField; y: AxisField; z: AxisField; log: boolean } = {
  x: 'responseTime', y: 'costsToRun', z: 'intelligence', log: true,
};

export const DEFAULT_PLOT_TYPE: PlotType = 'cost';

/** The model types the filter selects without a stored choice or a `type` parameter. */
export const DEFAULT_MODEL_TYPES: readonly ModelType[] = ['chat'];

const ALL_MODEL_TYPES = 'all';

/** The providers the filter hides without a stored choice or a `hide` parameter. */
export const DEFAULT_HIDDEN_PROVIDERS: readonly Provider[] = ['mistral'];

const NO_HIDDEN_PROVIDERS = 'none';

export interface UrlState {
  view: ViewTab;
  barMetric?: BarMetric;
  plotType?: PlotType;
  scatter3dX?: AxisField;
  scatter3dY?: AxisField;
  scatter3dZ?: AxisField;
  showAPI?: boolean;
  showLocal?: boolean;
  showDeprecated?: boolean;
  showNewModels?: boolean;
  hiddenProviders?: Provider[];
  groupByModel?: boolean;
  logScaleX?: boolean;
  logScale3d?: boolean;
  onlyPareto?: boolean;
  inputModalities?: InputModality[];
  outputModalities?: OutputModality[];
  modelTypes?: ModelType[];
}

export interface UrlSnapshot {
  view: ViewTab;
  barMetric: BarMetric;
  plotType: PlotType;
  scatter3dX: AxisField;
  scatter3dY: AxisField;
  scatter3dZ: AxisField;
  showAPI: boolean;
  showLocal: boolean;
  showDeprecated: boolean;
  showNewModels: boolean;
  hiddenProviders: readonly Provider[];
  groupByModel: boolean;
  logScaleX: boolean;
  logScale3d: boolean;
  onlyPareto: boolean;
  inputModalities: readonly InputModality[];
  outputModalities: readonly OutputModality[];
  modelTypes: readonly ModelType[];
}

export function parseHash(hash: string): UrlState | null {
  if (!hash || hash.length < 2) return null;
  const stripped = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!stripped.startsWith('/')) return null;

  const qIdx = stripped.indexOf('?');
  const path = qIdx === -1 ? stripped.slice(1) : stripped.slice(1, qIdx);
  const query = qIdx === -1 ? '' : stripped.slice(qIdx + 1);

  if (!VIEW_TABS.includes(path as ViewTab)) return null;
  const view = path as ViewTab;
  const out: UrlState = {view};

  const params = new URLSearchParams(query);

  const metric = params.get('metric');
  if (metric) {
    if (view === 'bar' && (BAR_METRIC_KEYS as readonly string[]).includes(metric)) {
      out.barMetric = metric as BarMetric;
    } else if (view === 'scatter' && (PLOT_TYPE_KEYS as readonly string[]).includes(metric)) {
      out.plotType = metric as PlotType;
    }
  }

  if (view === 'scatter3d') {
    const x = params.get('x');
    const y = params.get('y');
    const z = params.get('z');
    if (x && (AXIS_FIELD_KEYS as readonly string[]).includes(x)) out.scatter3dX = x as AxisField;
    if (y && (AXIS_FIELD_KEYS as readonly string[]).includes(y)) out.scatter3dY = y as AxisField;
    if (z && (AXIS_FIELD_KEYS as readonly string[]).includes(z)) out.scatter3dZ = z as AxisField;
  }

  const avail = params.get('avail');
  if (avail === 'api') {
    out.showAPI = true;
    out.showLocal = false;
  } else if (avail === 'local') {
    out.showAPI = false;
    out.showLocal = true;
  } else if (avail === 'both') {
    out.showAPI = true;
    out.showLocal = true;
  } else if (avail === 'none') {
    out.showAPI = false;
    out.showLocal = false;
  }

  const deprecated = params.get('deprecated');
  if (deprecated === '1') out.showDeprecated = true;
  else if (deprecated === '0') out.showDeprecated = false;

  const recent = params.get('new');
  if (recent === '1') out.showNewModels = true;
  else if (recent === '0') out.showNewModels = false;

  const hideNames = params.getAll('hide');
  const hidden = parseList(hideNames, PROVIDERS);
  if (hideNames.includes(NO_HIDDEN_PROVIDERS)) out.hiddenProviders = [];
  else if (hidden.length) out.hiddenProviders = hidden;

  const group = params.get('group');
  if (view === 'bar' && (group === '1' || group === '0')) out.groupByModel = group === '1';

  const log = params.get('log');
  if (log === '1' || log === '0') {
    const v = log === '1';
    if (view === 'scatter3d') out.logScale3d = v;
    else if (view === 'scatter') out.logScaleX = v;
  }

  const pareto = params.get('pareto');
  if (pareto === '1') out.onlyPareto = true;
  else if (pareto === '0') out.onlyPareto = false;

  const inputs = parseList(params.getAll('in'), INPUT_MODALITIES);
  if (inputs.length) out.inputModalities = inputs;
  const outputs = parseList(params.getAll('out'), OUTPUT_MODALITIES);
  if (outputs.length) out.outputModalities = outputs;
  const typeNames = params.getAll('type');
  const types = parseList(typeNames, MODEL_TYPES);
  if (typeNames.includes(ALL_MODEL_TYPES)) out.modelTypes = [];
  else if (types.length) out.modelTypes = types;

  return out;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function parseList<T extends string>(names: string[], known: readonly T[]): T[] {
  return known.filter(m => names.includes(m));
}

export function serializeHash(s: UrlSnapshot): string {
  const params = new URLSearchParams();

  if (s.view === 'bar' && s.barMetric !== 'intelligence') params.set('metric', s.barMetric);
  if (s.view === 'scatter' && s.plotType !== DEFAULT_PLOT_TYPE) params.set('metric', s.plotType);
  if (s.view === 'scatter3d') {
    if (s.scatter3dX !== SCATTER3D_DEFAULTS.x) params.set('x', s.scatter3dX);
    if (s.scatter3dY !== SCATTER3D_DEFAULTS.y) params.set('y', s.scatter3dY);
    if (s.scatter3dZ !== SCATTER3D_DEFAULTS.z) params.set('z', s.scatter3dZ);
  }

  // availability defaults: showAPI=true, showLocal=false → omit
  if (!(s.showAPI && !s.showLocal)) {
    let avail = 'none';
    if (!s.showAPI && s.showLocal) avail = 'local';
    else if (s.showAPI && s.showLocal) avail = 'both';
    params.set('avail', avail);
  }

  if (s.showDeprecated) params.set('deprecated', '1');
  if (s.showNewModels) params.set('new', '1');
  if (s.hiddenProviders.length === 0) params.set('hide', NO_HIDDEN_PROVIDERS);
  else if (!sameList(s.hiddenProviders, DEFAULT_HIDDEN_PROVIDERS)) s.hiddenProviders.forEach(p => params.append('hide', p));
  if (s.view === 'bar' && !s.groupByModel) params.set('group', '0');

  if (s.view === 'scatter' && !s.logScaleX) params.set('log', '0');
  if (s.view === 'scatter3d' && s.logScale3d !== SCATTER3D_DEFAULTS.log) params.set('log', s.logScale3d ? '1' : '0');

  if (s.onlyPareto) params.set('pareto', '1');
  s.inputModalities.forEach(m => params.append('in', m));
  s.outputModalities.forEach(m => params.append('out', m));
  if (s.modelTypes.length === 0) params.set('type', ALL_MODEL_TYPES);
  else if (!sameList(s.modelTypes, DEFAULT_MODEL_TYPES)) s.modelTypes.forEach(t => params.append('type', t));

  const q = params.toString();
  return q ? `#/${s.view}?${q}` : `#/${s.view}`;
}

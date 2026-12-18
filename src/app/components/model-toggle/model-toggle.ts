import {Component, computed, inject} from '@angular/core';
import {AppState, DeprecatedMode} from '../../state/app.state';
import {
  byIntelligenceDesc,
  hasModalities,
  hasModelType,
  INPUT_MODALITIES,
  InputModality,
  Modality,
  MODALITY_ICONS,
  MODALITY_LABELS,
  MODEL_TYPE_DESCRIPTIONS,
  MODEL_TYPE_ICONS,
  MODEL_TYPE_LABELS,
  MODEL_TYPES,
  ModelType,
  NEW_MODEL_MONTHS,
  OUTPUT_MODALITIES,
  OutputModality,
  Provider,
  PROVIDER_LABELS,
  PROVIDERS,
} from '../../models/ai-model.model';

export interface ModalityChip<T extends Modality> {
  modality: T;
  label: string;
  icon: string;
  active: boolean;
  /** Models that match the filter with this chip added. */
  count: number;
}

export interface ModelTypeChip {
  type: ModelType;
  label: string;
  icon: string;
  description: string;
  active: boolean;
  /** Models of this type that pass the modality filter. */
  count: number;
}

@Component({
  selector: 'app-model-toggle',
  standalone: true,
  templateUrl: './model-toggle.html',
  styleUrl: './model-toggle.scss',
})
export class ModelToggleComponent {
  readonly state = inject(AppState);

  readonly sortedModels = computed(() =>
    [...(this.state.searchResults() ?? this.state.availableModels())].sort(byIntelligenceDesc));

  readonly newModelMonths = NEW_MODEL_MONTHS;

  readonly deprecatedOptions: { mode: DeprecatedMode; label: string; title: string }[] = [
    {mode: 'none', label: 'None', title: 'Hide the deprecated models. The search still finds them.'},
    {mode: 'new', label: 'New', title: `Show the deprecated models released in the last ${NEW_MODEL_MONTHS} months`},
    {mode: 'all', label: 'All', title: 'Show all deprecated models'},
  ];

  readonly listedCount = computed(() => this.state.availableModels().length);
  readonly activeCount = computed(() => this.state.filteredModels().length);

  readonly inputChips = computed<ModalityChip<InputModality>[]>(() => {
    const inputs = this.state.inputModalities();
    const outputs = this.state.outputModalities();
    return INPUT_MODALITIES.map(modality => this.chip(modality, inputs.includes(modality), [...inputs, modality], outputs));
  });

  readonly outputChips = computed<ModalityChip<OutputModality>[]>(() => {
    const inputs = this.state.inputModalities();
    const outputs = this.state.outputModalities();
    return OUTPUT_MODALITIES.map(modality => this.chip(modality, outputs.includes(modality), inputs, [...outputs, modality]));
  });

  readonly typeChips = computed<ModelTypeChip[]>(() => {
    const types = this.state.modelTypes();
    const inputs = this.state.inputModalities();
    const outputs = this.state.outputModalities();
    const pool = this.state.modalityPool().filter(m => hasModalities(m, inputs, outputs));
    return MODEL_TYPES.map(type => ({
      type,
      label: MODEL_TYPE_LABELS[type],
      icon: MODEL_TYPE_ICONS[type],
      description: MODEL_TYPE_DESCRIPTIONS[type],
      active: types.includes(type),
      count: pool.filter(m => m.modelType === type).length,
    }));
  });

  readonly providerOptions = computed(() => {
    const hidden = this.state.hiddenProviders();
    return PROVIDERS.map((provider: Provider) => ({provider, label: PROVIDER_LABELS[provider], shown: !hidden.includes(provider)}));
  });

  readonly hasModalityFilter = computed(() =>
    this.state.inputModalities().length > 0 || this.state.outputModalities().length > 0
  );

  private chip<T extends Modality>(
    modality: T, active: boolean, inputs: InputModality[], outputs: OutputModality[],
  ): ModalityChip<T> {
    const types = this.state.modelTypes();
    const count = this.state.modalityPool().filter(m => hasModelType(m, types) && hasModalities(m, inputs, outputs)).length;
    return {modality, label: MODALITY_LABELS[modality], icon: MODALITY_ICONS[modality], active, count};
  }
}

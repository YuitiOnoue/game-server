import { FieldLabel } from '@/components/field-label';
import { SegmentedControl } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { MAX_FODINHA_LIVES, MIN_FODINHA_LIVES } from '@/domain/fodinha';
import type { FodinhaPresetConfig } from '@/domain/preset';

export function FodinhaConfigFields({
  value,
  onChange,
}: {
  value: FodinhaPresetConfig;
  onChange: (config: FodinhaPresetConfig) => void;
}) {
  return (
    <>
      <FieldLabel>Vidas iniciais</FieldLabel>
      <Stepper
        value={value.initialLives}
        min={MIN_FODINHA_LIVES}
        max={MAX_FODINHA_LIVES}
        label="vidas iniciais"
        onChange={(initialLives) => onChange({ ...value, initialLives })}
      />
      <SegmentedControl
        label="Contabilização de vidas"
        accessibilityLabel="Contabilização de vidas"
        value={value.mode}
        options={[
          { value: 'manual', label: 'Manual' },
          { value: 'automatic', label: 'Automática' },
        ]}
        onChange={(mode) => onChange({ ...value, mode })}
      />
    </>
  );
}

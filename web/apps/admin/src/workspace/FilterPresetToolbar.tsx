import { Button, Typography } from '@mui/material';
import {
  Toolbar,
  ToolbarRoot,
  ToolbarButton,
  type GridFilterModel,
  type ToolbarPropsOverrides,
} from '@mui/x-data-grid';
import { selectedPreset, type FilterPreset } from './filter-presets';

declare module '@mui/x-data-grid' {
  interface ToolbarPropsOverrides {
    presetOptions?: FilterPreset[];
    presetModel?: GridFilterModel;
    onPresetChange?: (model: GridFilterModel) => void;
  }
}

export function FilterPresetToolbar({
  presetOptions,
  presetModel,
  onPresetChange,
}: ToolbarPropsOverrides) {
  if (!presetOptions || !presetModel || !onPresetChange) return null;
  const selected = selectedPreset(presetModel, presetOptions);
  return (
    <Toolbar
      aria-label="Quick filters"
      render={
        <ToolbarRoot
          sx={{
            flex: '0 0 auto',
            justifyContent: 'flex-start',
            gap: 1,
            p: 1,
            overflowX: 'auto',
            bgcolor: 'background.default',
          }}
        />
      }
    >
      <Typography
        variant="body2"
        component="span"
        color="text.secondary"
        sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        Quick filters:
      </Typography>
      {presetOptions.map((preset) => (
        <ToolbarButton
          key={preset.label}
          aria-pressed={selected === preset.label}
          onClick={() => onPresetChange(preset.model)}
          render={
            <Button
              size="small"
              variant={selected === preset.label ? 'contained' : 'outlined'}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            />
          }
        >
          {preset.label}
        </ToolbarButton>
      ))}
    </Toolbar>
  );
}

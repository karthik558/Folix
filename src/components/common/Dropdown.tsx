'use client';

import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

interface DropdownProps {
  label: string;
  value: string | number;
  onValueChange: (value: string) => void;
  options: { value: string; label: string; fontFamily?: string }[];
  className?: string;
}

export function Dropdown({ label, value, options, onValueChange, className }: DropdownProps) {
  // Prefix values because PDF forms can contain a selectable empty string.
  const selected = options.find(option => option.value === String(value));
  return (
    <Select.Root value={selected ? ':' + selected.value : ''} disabled={!options.length}
      onValueChange={key => onValueChange(key.slice(1))}>
      <Select.Trigger aria-label={label}
        className={`inline-flex min-w-0 max-w-full items-center justify-between gap-2 cursor-pointer disabled:opacity-50 data-[state=open]:border-primary ${className ?? ''}`}>
        <span className="truncate"><Select.Value placeholder={String(value) || 'Select…'} /></span>
        <Select.Icon asChild><ChevronDown className="size-3.5 shrink-0 text-muted-foreground" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={5} collisionPadding={10}
          className="z-[10000] min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] max-h-[min(20rem,var(--radix-select-content-available-height))] overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-lg"
          onKeyDown={event => event.stopPropagation()}>
          <Select.Viewport className="p-1">
            {options.map(option => (
              <Select.Item key={option.value} value={':' + option.value} textValue={option.label}
                className="flex items-center justify-between gap-3 rounded-md py-2 px-2.5 text-xs cursor-pointer outline-none data-[highlighted]:bg-secondary data-[state=checked]:text-primary">
                <Select.ItemText><span style={{ fontFamily: option.fontFamily }}>{option.label || 'None'}</span></Select.ItemText>
                <Select.ItemIndicator><Check className="size-3.5" /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

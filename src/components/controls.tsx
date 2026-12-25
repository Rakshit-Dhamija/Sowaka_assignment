"use client";

import React, { useId } from "react";

interface ChoiceProps<T extends string | number> {
  label: string;
  note?: React.ReactNode;
  value: NoInfer<T>;
  options: readonly (readonly [value: T, label: React.ReactNode])[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Pick one of a few. Real radio buttons underneath, so keys and screen readers work. */
export function Choice<T extends string | number>({
  label,
  note,
  value,
  options,
  onChange,
  disabled,
}: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className="mb-2 text-sm text-bone">{label}</legend>
      <div className="choice">
        {options.map(([option, text]) => (
          <label key={option} className="choice-option">
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
      {note && <p className="mt-1.5 text-sm text-smoke">{note}</p>}
    </fieldset>
  );
}

interface ToggleProps {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Toggle({
  label,
  detail,
  checked,
  onChange,
  disabled,
}: ToggleProps) {
  return (
    <label
      className={`flex min-h-12 items-center justify-between gap-6 ${
        disabled ? "opacity-60" : "cursor-pointer"
      }`}
    >
      <span>
        <span className="block">{label}</span>
        {detail && <span className="block text-sm text-smoke">{detail}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function Slider({
  label,
  value,
  min,
  max,
  onChange,
  disabled,
}: SliderProps) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 100;
  return (
    <label className={`block ${disabled ? "opacity-60" : ""}`}>
      <span className="flex items-baseline justify-between text-sm text-bone">
        {label}
        <strong className="numerals font-display text-2xl font-medium text-ivory">
          {value}
        </strong>
      </span>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

import React from 'react';
import InfoIcon from '../InfoIcon';
import { inputClass, fieldLabelClass } from './styles';

/**
 * A labelled number input. `fieldProps` comes from useFieldError and carries the id plus
 * the invalid state, so the label, the input, and its error message stay connected.
 */
const NumberField = ({ label, info, name, value, onChange, fieldProps, placeholder, children }) => (
  <div>
    <label htmlFor={fieldProps.id} className={fieldLabelClass}>
      {label}
      {info && <InfoIcon info={info} />}
    </label>
    <input
      {...fieldProps}
      type="number"
      step="any"
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`${inputClass} ${fieldProps.className}`}
    />
    {children}
  </div>
);

export default NumberField;

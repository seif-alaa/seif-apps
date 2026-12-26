Text, number, long text and checkbox. Provide a visible `label` for every control.
- Placeholders show an example, never the label.
- Error: `aria-invalid="true"` plus `.help--error` saying how to fix it. Validate when the person leaves the field, not while typing.
- Input text is always 16px, so iPhones do not zoom.
- Numbers use `inputmode="numeric"` and Western digits in both languages.

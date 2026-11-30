/**
 * The filter combobox's value back to the schema type: the combobox delivers `string`, and `''`
 * (the "todos" option) or any text outside the list becomes `undefined` - which removes the
 * parameter from the URL. By searching the list, and not by assertion.
 */
export function optionOf<TOption extends string>(
  options: ReadonlyArray<TOption>,
  value: string,
): TOption | undefined {
  return options.find((option) => option === value)
}

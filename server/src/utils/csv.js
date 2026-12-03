export function csvCell(value) {
  return (
    '"' +
    String(value ?? '')
      .replace(/^[=+@-]/, "' $&")
      .replaceAll('"', '""') +
    '"'
  );
}

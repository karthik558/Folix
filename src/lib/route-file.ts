// One-shot handoff between client routes. Only the opaque ID enters browser history.
let pending: { id: string; file: File } | undefined;

export function routeFile(path: string, file: File) {
  const id = crypto.randomUUID();
  pending = { id, file };
  return path + (path.includes('?') ? '&' : '?') + 'source=' + id;
}

export function consumeFile() {
  if (!pending || new URLSearchParams(location.search).get('source') !== pending.id) return;
  const { file } = pending;
  pending = undefined;
  return file;
}

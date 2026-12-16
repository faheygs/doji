// Offline design fixtures require their explicit document; Dev defaults to Staging.
export function developmentDocument(path: string, personas: boolean) {
  if (!personas) return 'login';
  if (path.split('?')[0] === '/removal-reply.html') return 'requester';
  return path.split('?')[0] === '/workspace-preview.html' ? 'design' : 'persona';
}

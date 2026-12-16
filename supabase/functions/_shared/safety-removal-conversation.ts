const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const uuid = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const date = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 80 && Number.isFinite(Date.parse(v));

export function safetyReplyInput(body: Record<string, unknown>) {
  if (
    !uuid(body.requestId) ||
    !uuid(body.commandId) ||
    typeof body.message !== 'string' ||
    !body.message.trim() ||
    body.message.length > 3000
  )
    return null;
  return { p_request_id: body.requestId, p_command_id: body.commandId, p_body: body.message };
}

/** Only the caller's receipt and public correspondence may cross the public boundary. */
export function safetyConversationResult(
  value: unknown,
  id: string,
  reply: boolean,
  requestId?: unknown,
  commandId?: unknown,
) {
  if (!object(value) || value.id !== id || !date(value.received_at)) throw Error('Invalid receipt');
  if (reply) {
    if (
      value.outcome !== 'saved' ||
      value.request_id !== requestId ||
      value.command_id !== commandId
    )
      throw Error('Invalid reply receipt');
    return {
      id,
      outcome: 'saved',
      request_id: requestId,
      command_id: commandId,
      received_at: value.received_at,
    };
  }
  if (
    !['received', 'reviewing', 'needs_information', 'removed', 'not_actionable'].includes(
      String(value.state),
    ) ||
    !date(value.updated_at) ||
    !date(value.deadline_at) ||
    typeof value.message !== 'string' ||
    value.message.length > 2000 ||
    !(value.request_id === null || uuid(value.request_id)) ||
    !Array.isArray(value.messages) ||
    value.messages.length > 30
  )
    throw Error('Invalid conversation');
  const messages = value.messages.map((entry) => {
    if (
      !object(entry) ||
      typeof entry.id !== 'string' ||
      entry.id.length > 80 ||
      !date(entry.at) ||
      !['reviewer', 'requester'].includes(String(entry.sender)) ||
      typeof entry.body !== 'string' ||
      entry.body.length > 3000
    )
      throw Error('Invalid conversation message');
    return { id: entry.id, at: entry.at, sender: entry.sender, body: entry.body };
  });
  if (new Set(messages.map((m) => m.id)).size !== messages.length) throw Error('Duplicate message');
  return {
    id,
    received_at: value.received_at,
    deadline_at: value.deadline_at,
    state: value.state,
    message: value.message,
    updated_at: value.updated_at,
    request_id: value.request_id,
    messages,
  };
}

export type ReportInformation = Readonly<{
  id: string;
  report_id: string;
  question: string;
  created_at: string;
  response: string | null;
  responded_at: string | null;
}>;
export type ReportConversationPage = { items: ReportInformation[]; hasMore: boolean };
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export const reportUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v);
const date = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v));
const text = (v: unknown, max: number): v is string =>
  typeof v === 'string' && [...v].length <= max;

/** Project only reporter-visible fields. Internal case data never enters this model. */
export function reportConversationPage(value: unknown, limit = 20): ReportConversationPage {
  if (
    !record(value) ||
    value.contract_version !== 1 ||
    !Array.isArray(value.items) ||
    value.items.length > limit + 1
  )
    throw Error('Report conversation could not be verified.');
  const items = value.items.map((v: unknown): ReportInformation => {
    if (
      !record(v) ||
      !reportUuid(v.id) ||
      !reportUuid(v.report_id) ||
      !text(v.question, 1000) ||
      !date(v.created_at) ||
      !(
        (v.response === null && v.responded_at === null) ||
        (text(v.response, 2000) && date(v.responded_at))
      )
    )
      throw Error('Report conversation could not be verified.');
    return {
      id: v.id,
      report_id: v.report_id,
      question: v.question,
      created_at: v.created_at,
      response: v.response as string | null,
      responded_at: v.responded_at as string | null,
    };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw Error('Duplicate conversation rows.');
  return { items: items.slice(0, limit), hasMore: items.length > limit };
}
export function reportConversationReceipt(value: unknown, requestId: string, reportId: string) {
  if (
    !record(value) ||
    value.request_id !== requestId ||
    value.report_id !== reportId ||
    typeof value.replayed !== 'boolean'
  )
    throw Error('The report action could not be confirmed.');
  return { requestId, reportId, replayed: value.replayed };
}

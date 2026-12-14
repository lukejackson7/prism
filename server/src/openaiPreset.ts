// Standard Responses API pricing verified against these official pages.
export const openaiPreset = {
  model:'gpt-6-luna', input_rate:0.10, output_rate:0.50, search_rate:0.01,
  tokens:4096, budget:2, enabled:true, pricing_confirmed:true,
  verified_at:'2026-12-14',
  pricing_source:'https://developers.openai.com/api/docs/pricing',
  model_source:'https://developers.openai.com/api/docs/models/gpt-6-luna',
  tool_source:'https://developers.openai.com/api/docs/guides/tools-web-search',
  pricing_scope:'Standard short context, USD; search content billed at input rate. Reservations are estimates, not guaranteed billing limits.'
} as const;

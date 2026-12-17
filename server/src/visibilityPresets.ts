// Official model/tool/pricing documentation checked 2026-12-17. Account access
// still requires a connectivity check; native search execution is checked per run.
export const visibilityPresets = {
  claude:{model:'claude-haiku-5-5',tokens:4096,input_rate:0.10,output_rate:0.50,search_rate:0.01,
    model_source:'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
    tool_source:'https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool',
    pricing_source:'https://platform.claude.com/docs/en/about-claude/pricing'},
  gemini:{model:'gemini-3.5-flash-lite',tokens:4096,input_rate:0.30,output_rate:2.50,search_rate:0.014,
    model_source:'https://aistudio.google.com/docs/models/gemini-3.5-flash-lite',
    tool_source:'https://aistudio.google.com/docs/google-search',
    pricing_source:'https://aistudio.google.com/docs/pricing'}
} as const;

export const MODEL_COOKIE_NAME = "eve_hi0_model";

export interface ModelOption {
  readonly id: string;
  readonly label: string;
  readonly provider: string;
}

export const AVAILABLE_MODELS: readonly ModelOption[] = [
  {
    id: "google/gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "Google",
  },
  {
    id: "google/gemini-4-neon",
    label: "Gemini 4 Neon",
    provider: "Google",
  },
  {
    id: "google/gemini-4-carbon",
    label: "Gemini 4 Carbon",
    provider: "Google",
  },
];

export const DEFAULT_MODEL_ID = AVAILABLE_MODELS[0]!.id;

export function resolveModelOption(rawId: string | null | undefined): ModelOption {
  const normalized = typeof rawId === "string" ? rawId.trim() : "";
  if (!normalized) return AVAILABLE_MODELS[0]!;
  return AVAILABLE_MODELS.find((m) => m.id === normalized) ?? AVAILABLE_MODELS[0]!;
}

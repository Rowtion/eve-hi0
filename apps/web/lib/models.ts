export const MODEL_COOKIE_NAME = "eve_hi0_model";

export interface ModelOption {
  readonly id: string;
  readonly label: string;
  readonly provider: string;
}

export const AVAILABLE_MODELS: readonly ModelOption[] = [
  {
    id: "deepseek/deepseek-v4.1-flash",
    label: "DeepSeek V4.1 Flash",
    provider: "DeepSeek",
  },
  {
    id: "zai/glm-5.3-flash",
    label: "GLM 5.3 Flash",
    provider: "Z.ai",
  },
  {
    id: "amazon/ergo-1.0",
    label: "Ergo 1.0",
    provider: "Amazon",
  },
  {
    id: "zai/glm-5.3",
    label: "GLM 5.3",
    provider: "Z.ai",
  },
  {
    id: "moonshotai/kimi-k3.1-pro",
    label: "Kimi K3.1 Pro",
    provider: "Moonshot AI",
  },
  {
    id: "moonshotai/kimi-k3",
    label: "Kimi K3",
    provider: "Moonshot AI",
  },
];

export const DEFAULT_MODEL_ID = AVAILABLE_MODELS[0]!.id;

export function resolveModelOption(rawId: string | null | undefined): ModelOption {
  const normalized = typeof rawId === "string" ? rawId.trim() : "";
  if (!normalized) return AVAILABLE_MODELS[0]!;
  return AVAILABLE_MODELS.find((m) => m.id === normalized) ?? AVAILABLE_MODELS[0]!;
}

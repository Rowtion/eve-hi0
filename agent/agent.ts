import { defineAgent } from "eve";
import { defineDynamic } from "eve/models";
import { resolveModelOption } from "./lib/models";

export default defineAgent({
  defaultTools: false,
  model: defineDynamic((ctx) => {
    const attrs = ctx.session.auth.current?.attributes as { modelId?: string } | undefined;
    return resolveModelOption(attrs?.modelId).id;
  }),
});

import { defineSandbox } from "eve/sandbox";
import { JustBashSandbox } from "eve/sandbox/just-bash";

// All real compute, GUI apps, and shell/Code Mode execution run inside the user's
// dedicated Hi0 120 FPS Wayland Vercel Sandbox via the dynamic `hi0` MCP connection.
// Using JustBashSandbox avoids provisioning a second redundant VM per eve session.
export const environment = JustBashSandbox.environment({ autoInstall: false });

export default defineSandbox(() => environment.open());

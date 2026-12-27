// Lets Node run the app's TypeScript, which imports without file extensions.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".")) throw error;
      return nextResolve(specifier + ".ts", context);
    }
  },
});

import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Lets pages in the browser sign people up, in and out.
export const authClient = createAuthClient({ plugins: [usernameClient()] });

// Launcher for the e2e mock Supabase (kept separate from mock-supabase.mjs so
// the tests can import its fixtures without starting a server).
import { createMockServer, PORT } from "./mock-supabase.mjs";

createMockServer().listen(PORT, () => {
  console.log(`mock supabase listening on ${PORT}`);
});

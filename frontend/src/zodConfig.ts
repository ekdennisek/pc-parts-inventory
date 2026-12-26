import { z } from "zod";

// By default Zod generates code at runtime, which the Content-Security-Policy forbids. Must be
// imported before anything that creates a schema
z.config({ jitless: true });

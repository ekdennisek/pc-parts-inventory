/**
 * Creates a user, or changes the password of an existing one. Only a hash of the password leaves this
 * computer. Changing the password also logs the user out everywhere.
 *
 *     npm run set-password -w backend -- <username>
 */
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { text } from "node:stream/consumers";
import { usernameSchema } from "@pc-parts/shared";
import { eq } from "drizzle-orm";
import { hashPassword } from "../src/auth/password";
import { databaseHost, databaseName, db, pool } from "../src/db/client";
import { loginAttempts, sessions, users } from "../src/db/schema";

const MIN_LENGTH = 12;
const MAX_LENGTH = 256;

/** Asks for input without showing what is typed */
const askSecret = async (question: string): Promise<string> => {
    process.stdout.write(question);
    const readline = createInterface({
        input: process.stdin,
        output: new Writable({ write: (_chunk, _encoding, done) => done() }),
        terminal: true,
    });
    readline.on("SIGINT", () => process.exit(130));
    const answer = await readline.question("");
    readline.close();
    process.stdout.write("\n");
    return answer;
};

const readPassword = async (): Promise<string> => {
    if (!process.stdin.isTTY) return (await text(process.stdin)).replace(/\r?\n$/, "");

    const password = await askSecret("New password: ");
    if ((await askSecret("Repeat it: ")) !== password) throw new Error("The passwords differ");
    return password;
};

const setPassword = async (usernameArgument: string | undefined): Promise<void> => {
    const { data: username } = usernameSchema.safeParse(usernameArgument);
    if (!username) throw new Error("Usage: npm run set-password -w backend -- <username>");

    console.log(`User "${username}" in the database ${databaseName} on ${databaseHost}`);
    const password = await readPassword();
    if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
        throw new Error(`The password must have ${MIN_LENGTH} to ${MAX_LENGTH} characters`);
    }
    const passwordHash = await hashPassword(password);

    await db.transaction(async (transaction) => {
        const [existing] = await transaction
            .update(users)
            .set({ passwordHash })
            .where(eq(users.username, username))
            .returning({ id: users.id });
        if (existing) {
            await transaction.delete(sessions).where(eq(sessions.userId, existing.id));
            await transaction.delete(loginAttempts).where(eq(loginAttempts.username, username));
        } else {
            await transaction.insert(users).values({ username, passwordHash });
        }
        console.log(existing ? "Changing the password" : "Creating the user");
    });
    console.log("Done");
};

try {
    await setPassword(process.argv[2]);
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
} finally {
    await pool.end();
}

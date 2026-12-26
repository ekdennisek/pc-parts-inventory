import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// OWASP's recommendation for scrypt with 32 MB of memory. The parameters are stored in every hash,
// so they can be raised without breaking existing passwords
const COST = 2 ** 15;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 3;
const KEY_LENGTH = 32;

const deriveKey = (password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        // Different keyboards can encode the same letter, such as "ö", in different ways
        scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) =>
            error ? reject(error) : resolve(key),
        );
    });

const scryptOptions = (cost: number, blockSize: number, parallelization: number) => ({
    cost,
    blockSize,
    parallelization,
    // Node's default limit is just too low for these parameters
    maxmem: 256 * cost * blockSize,
});

/** Gives "scrypt$cost$blockSize$parallelization$salt$key" */
const formatHash = (salt: Buffer, key: Buffer): string =>
    [
        "scrypt",
        COST,
        BLOCK_SIZE,
        PARALLELIZATION,
        salt.toString("base64"),
        key.toString("base64"),
    ].join("$");

/** A hash that no password matches, but that takes as long to check as a real one */
export const UNMATCHABLE_HASH = formatHash(Buffer.alloc(16), Buffer.alloc(KEY_LENGTH));

export const hashPassword = async (password: string): Promise<string> => {
    const salt = randomBytes(16);
    const options = scryptOptions(COST, BLOCK_SIZE, PARALLELIZATION);
    return formatHash(salt, await deriveKey(password, salt, options));
};

export const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
    const [algorithm, cost, blockSize, parallelization, salt, key] = hash.split("$");
    if (algorithm !== "scrypt" || !key) throw new Error("Unknown password hash format");

    const options = scryptOptions(Number(cost), Number(blockSize), Number(parallelization));
    const actual = await deriveKey(password, Buffer.from(salt, "base64"), options);
    return timingSafeEqual(actual, Buffer.from(key, "base64"));
};

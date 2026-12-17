import { z } from "zod";

// zod 4 changed the default error wording. The original application runs zod 3 and its forms show that text
// (the login-invalid state of the proof), so the port keeps zod 3's messages. Messages written in a schema still win.
const parsedType = (v) => {
    if (v === null) return "null";
    if (Array.isArray(v)) return "array";
    if (typeof v === "number" && Number.isNaN(v)) return "nan";
    if (v instanceof Date) return "date";
    return typeof v;
};
const quote = (vs) => vs.map((v) => (typeof v === "string" ? `'${v}'` : String(v))).join(" | ");

export function zod3Message(iss) {
    switch (iss.code) {
        case "invalid_type":
            return iss.input === undefined
                ? "Required"
                : `Expected ${iss.expected}, received ${parsedType(iss.input)}`;
        case "invalid_value": {
            const kind = typeof iss.input;
            if (iss.input === undefined) return "Required";
            if (kind !== "string" && kind !== "number") {
                return `Expected ${quote(iss.values)}, received ${parsedType(iss.input)}`;
            }
            return `Invalid enum value. Expected ${quote(iss.values)}, received ${quote([iss.input])}`;
        }
        case "too_small":
            if (iss.origin === "string") {
                return `String must contain ${iss.inclusive ? "at least" : "over"} ${iss.minimum} character(s)`;
            }
            if (iss.origin === "number") {
                return `Number must be ${iss.inclusive ? "greater than or equal to" : "greater than"} ${iss.minimum}`;
            }
            return undefined;
        case "invalid_format":
            return iss.format === "email" ? "Invalid email" : undefined;
        default:
            return undefined;
    }
}

z.config({ customError: zod3Message });

export { z };

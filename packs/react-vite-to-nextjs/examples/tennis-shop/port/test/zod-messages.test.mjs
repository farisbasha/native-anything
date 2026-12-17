// The port keeps zod 3's validation wording on zod 4. Expected text in zod3-messages.json was captured from zod 3.25.76.
// Run: node --test test/zod-messages.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "../src/lib/zod.mjs";

const expected = JSON.parse(readFileSync(new URL("./zod3-messages.json", import.meta.url)));
const cases = {
    login: [z.object({ email: z.string().email(), password: z.string().min(4) }), [{}, { email: "a", password: "abc" }, { email: null, password: 5 }, { email: "a@b.co", password: "abcd" }]],
    reg: [z.object({ name: z.string().min(1), address: z.object({ street: z.string().min(2), zipCode: z.string().min(5), city: z.string().min(2) }), email: z.string().email(), password: z.string().min(4), role: z.enum(["admin", "customer"]) }), [{}, { name: "", address: { street: "a", zipCode: "1", city: "c" }, email: "x", password: "1", role: "zz" }, { name: 3, address: null, email: [], password: {}, role: null }]],
    edit: [z.object({ name: z.string().min(1), price: z.number().min(1), stockQuantity: z.number().min(1), category: z.string().min(1) }), [{}, { name: "", price: 0, stockQuantity: 0, category: "" }, { name: "a", price: "x", stockQuantity: NaN, category: "c" }]],
    add: [z.object({ category: z.enum(["Rackets", "Shoes"]), price: z.string().min(1), description: z.string() }), [{}, { category: "x", price: "", description: 1 }]],
};

for (const [name, [schema, inputs]] of Object.entries(cases)) {
    test(`${name}: messages are the ones zod 3 gave`, () => {
        const got = inputs.map((i) => {
            const r = schema.safeParse(i);
            return r.success ? "ok" : r.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`);
        });
        assert.deepEqual(got, expected[name]);
    });
}

test("a message written in the schema wins", () => {
    const r = z.string().min(3, "short").safeParse("a");
    assert.equal(r.error.issues[0].message, "short");
});

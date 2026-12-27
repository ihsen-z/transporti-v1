import { describe, expect, it } from "vitest";
import { telephoneValide } from "./telephone";

describe("telephoneValide", () => {
  it.each(["20123456", "+216 20 123 456", "00216-20-123-456", "+33612345678"])(
    "accepte %s",
    (numero) => expect(telephoneValide(numero)).toBe(true),
  );

  it.each(["", "abc", "123", "+", "2012345a", "1234567890123456"])(
    "refuse « %s »",
    (numero) => expect(telephoneValide(numero)).toBe(false),
  );
});

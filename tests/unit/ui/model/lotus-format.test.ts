// Lotus cell formats (fix round 6): the format byte of a WK1 cell record (WSFF Appendix A, Table 8,
// design/refs/lotus/WSFF3-mettalogic.TXT): bit 7 protection, bits 4-6 the type, bits 0-3 the decimals.
import { describe, expect, it } from "vitest";
import { lotusFormat } from "../../../../src/ui/model/lotus-format.ts";

describe("lotusFormat", () => {
  it("comma, percent, currency, fixed and scientific, with their decimals", () => {
    expect(lotusFormat(1272032000, 0xc0)).toBe("1,272,032,000");
    expect(lotusFormat(-32832000, 0x40)).toBe("(32,832,000)");
    expect(lotusFormat(1.5252983, 0xb2)).toBe("152.53%");
    expect(lotusFormat(-0.0258134, 0x32)).toBe("-2.58%");
    expect(lotusFormat(1234.5, 0x22)).toBe("$1,234.50");
    expect(lotusFormat(-1234.5, 0x22)).toBe("($1,234.50)");
    expect(lotusFormat(3.14159, 0x01)).toBe("3.1");
    expect(lotusFormat(1272032000, 0x12)).toBe("1.27E+09");
    expect(lotusFormat(0.000123, 0x11)).toBe("1.2E-04");
  });

  it("leaves general, default, +/- and the date formats to the general display", () => {
    for (const f of [0x71, 0xf1, 0x7f, 0xff, 0x70, 0x72, 0x73, 0x74, 0x75]) expect(lotusFormat(42, f)).toBeNull();
  });

  it("never shows a value that is not a finite number", () => {
    expect(lotusFormat(Number.NaN, 0xc0)).toBeNull();
  });
});

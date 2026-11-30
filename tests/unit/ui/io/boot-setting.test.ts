import { describe, expect, it } from "vitest";
import { BOOT_SETTING, shouldPlayBoot } from "../../../../src/ui/io/boot-setting.ts";

const store = (value: string | null) => ({ getItem: (key: string) => (key === BOOT_SETTING ? value : null) });

describe("the floppy boot setting (floppy-boot requirement 3)", () => {
  it("only lazarus:floppy-boot = off turns it off", () => {
    expect(BOOT_SETTING).toBe("lazarus:floppy-boot");
    expect(shouldPlayBoot(store("off"))).toBe(false);
    for (const v of [null, "on", "OFF", "", "false"]) expect(shouldPlayBoot(store(v)), String(v)).toBe(true);
  });

  it("a storage that throws, or none, means play", () => {
    expect(shouldPlayBoot({ getItem: () => { throw new Error("blocked"); } })).toBe(true);
    expect(shouldPlayBoot(undefined)).toBe(true);
  });
});

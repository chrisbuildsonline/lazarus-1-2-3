// The one setting the app reads (floppy-boot requirement 3): localStorage "lazarus:floppy-boot" set to
// "off" turns the boot off, for example in a test suite or a kiosk. Read only, never written. A
// missing key, any other value, or a storage that throws (blocked cookies) means play.
export const BOOT_SETTING = "lazarus:floppy-boot";

export function shouldPlayBoot(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(BOOT_SETTING) !== "off";
  } catch {
    return true;
  }
}

# Evidence: the slash-menu tree

Written 2026-12-01. Every entry of `src/macro/menu.ts` names one of the sources below. All three are local copies in the repo; nothing was fetched for this spec.

## Sources

| Code | Document | Local copy | Release |
|---|---|---|---|
| R1A | Lotus 1-2-3 User's Manual, Release 1A, for the Victor 9000 (Lotus Development Corporation, 1983). Appendix "1-2-3 and PrintGraph Command Trees", index pages I-1 to I-6; chapter 6 "Using 1-2-3 Commands", pp. 6-2 to 6-6 | `design/refs/lotus-semantics/lotus123-bitsavers-manual.txt` (text of the bitsavers.org scan `pdf/victor/victor9000/Lotus_123.pdf`), command trees from line 13240 | 1A |
| R2QR | 1-2-3 Quick Reference (Lotus, 1985). Names `.WK1` worksheet files and "1-2-3 version 2.01", so it is a Release 2 card | `design/refs/lotus-semantics/lotus123-quickref.txt`, section "Label Alignment", p. 15 | 2 |
| R23 | Lotus 1-2-3 Release 2.3 Functions and Macros Guide (1991) | `design/refs/lotus-semantics/lotus123-r23-functions-macros-guide.txt` (OCR text of a public HTML mirror; noisy) | 2.3 |

R1A is the only source with the whole tree. It is Release 1A, not Release 2. R2QR and R23 are Release 2 sources, but they name single command paths in running text, not the tree. So the tree in `menu.ts` is R1A's, kept where no Release 2 source contradicts it. It is corrected or extended only where R2QR or R23 name a Release 2 path.

## The rules the parser relies on

| Fact | Source | Status |
|---|---|---|
| A command is built by choosing one keyword per menu; typing the keyword's first letter chooses it, upper or lower case alike | R1A p. 6-2 to 6-3: "Type the keyword's first letter. Type in uppercase or lowercase—they're equivalent in 1-2-3 commands." | one source (1A) |
| In one menu every keyword starts with a different letter | R1A p. 6-3: "1-2-3's command menus are constructed so that each command keyword in a given menu begins with a different letter." R23 pp. 145-146 says macro menus "work the same way as 1-2-3 menus" and that an item is chosen "by typing the first character" | two sources |
| Examples of code letters: /Worksheet Insert Column is /WIC, /Graph Options Legend is /GOL | R1A p. 6-3 | one source |
| Some menus are "sticky": after a choice 1-2-3 stays in the menu, which has a Quit option | R1A pp. 6-5 to 6-6 | one source. Which menus are sticky is in Figure 6-5, an image the text does not carry |
| The Print Printer menu stays open after Range is answered, and after Go; Quit leaves it | R23 pp. 175-176: "/pprLABEL~ selects /Print Printer Range and enters LABEL as the print range", then "oouqaq selects Options Other Unformatted ..., leaves the /Print Printer Options menu, selects Align ... and leaves the /Print menu"; "/ppgq ... selects /Print Printer Go Quit". R1A I-4: Print Quit "Return to Ready mode" | **two sources** |
| The Print Printer Options menu stays open after Other Unformatted; its Quit returns to the Print Printer menu | R23 pp. 175 ("oouq ... leaves the /Print Printer Options menu"); R1A I-4 (Options Quit "Return to main Print menu") | **two sources** |
| How many answers a choice asks for (a range, a file name, a number) | Stated for Print Printer Range (one range, R23 p. 175; R1A p. 15-7 "Set range to be printed") and Range Erase (one range, R23 p. 150 "/reDATA_RANGE~"; R1A I-3 "Erase contents of specified range"). No answer: Print Printer Go, Align, Page, Quit, Options Other Unformatted (R23 pp. 175-176, "~agpq" in the Learn example on p. 105 is OCR-damaged), Line (R1A I-4 "Advance printer one line") | per entry, see `menu.ts`. Every other choice has no answer count |

## Where Release 2 differs from the 1A tree

| Path | 1A (R1A) | Release 2 | Used |
|---|---|---|---|
| /Worksheet C | Column-Width > Set, Reset | Column > Set-Width, Reset-Width, Hide, Display, Column-Range > Set-Width, Reset-Width (R23 p. 173: "/wch selects /Worksheet Column Hide", "/wcd ... /Worksheet Column Display", "/wccr ... Column Column-Range Reset-Width"; the OCR prints "/wees" for the Set-Width line; p. 175 names "/Worksheet Column Set-Width") | Release 2 |
| /Range L | Label-Prefix | Label (R2QR p. 15 "/Range Label: Changes the label prefix for all labels in a range") | Release 2 name, same key |
| /Worksheet Global L | Label-Prefix | Label-Prefix (R2QR p. 15) | both agree |
| /Print File | Range, Line, ... after the file name | not read | leaf: the file name comes first and its menu is not sourced |

Release 2 paths that R1A lacks and R23 names (one source each, key by the first-letter rule): /Range Value and /Range Transpose (p. 119), /Worksheet Erase Yes (p. 141), /Worksheet Learn Erase (p. 105, Release 2.2 and later), /Worksheet Global Default Other International Punctuation (p. 2), /Worksheet Global Default Other Add-In Set (p. 178), /File Admin Link-Refresh (p. 119, Release 2.3), /Add-In Attach, Detach and Invoke (pp. 52, 178, Release 2.2 and later).

## Checked against R23's own keystrokes

R23 prints these keystrokes with the path they select. The step tests use each one:

| Keystrokes | Path R23 gives | Page |
|---|---|---|
| `/pprLABEL~` | Print Printer Range | 175 |
| `oouq` (after the above) | Options Other Unformatted, then leaves the Options menu | 175 |
| `a`, `q` | Align, then leaves the /Print menu | 175-176 |
| `/ppgq` | Print Printer Go Quit | 176 |
| `/wgc` | Worksheet Global Column-Width | 173 |
| `/wch`, `/wcd` | Worksheet Column Hide, Worksheet Column Display | 173 |
| `/wccr` | Worksheet Column Column-Range Reset-Width | 173 |
| `/wic`, `/wdc` | Worksheet Insert Column, Worksheet Delete Column | 173 |
| `/RNLD` | Range Name Labels Down | 174 |
| `/reDATA_RANGE~` | Range Erase (named in the text as "/Range Erase") | 150 |
| `/rfd2~~`, `/rfc2~~` | the cell formatted as DD-MMM, and as Currency with two decimal places | 123 |
| `/c{RIGHT 5}~LAST~` | "copies the current record" (Copy) | 176 |

## Not sourced, and therefore not in the tree

- /System, /Worksheet Global Zero, /Worksheet Page, /Data Matrix, Regression and Parse, /Range Search: named only by Release 3.1 sources or not at all.
- The choices after /Print File, the Combine sub-choices (Entire-File, Named-Range), the Margins sub-choices, the Format sub-choices of a graph axis scale, the Date formats 4 and 5 and the Time formats.
- Which other menus stay open. R1A p. 6-6 says the sticky menus "have Quit options so that you can return to Ready mode", and the tree gives a Quit to Print Printer, its Options, Graph, Graph Reset, Graph Options, its Format and the two Scale axes, Data Sort, Data Query, Worksheet Global Default and its Printer menu. `menu.ts` marks exactly the menus with a Quit choice as `stays`. That is an inference from p. 6-6 (sticky implies a Quit), checked by R23 only for the two Print menus. It is safe for the others: their choices have no answer count, so the parser never resumes in them, and after such a choice the walk ends (design.md "Reading a slash"). A Quit choice carries `quits`.

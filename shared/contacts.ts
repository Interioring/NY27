// Reading a list of contacts: CSV files, typed lines and phone numbers. Used by the
// bulk send page (/send), the sender server and the operator's scripts.
import { cleanText, LIMITS } from "./greeting.ts";

/** The most people one send goes to, and one WhatsApp number a day. The sender server holds the same line. */
export const MAX_CONTACTS = 100;
/** The most people a list holds: it goes out MAX_CONTACTS a day. */
export const MAX_LIST = 500;

export const NO_NUMBER = "no phone number";
/** The problem of the rows in a file that doesn't say which column holds the names. */
export const NO_NAME_COLUMN = "no name column";

/** The problem of a row whose name was damaged before we got it: "Amma ??" must not go on a film. */
export const LETTERS_LOST = "letters are missing from the name (in Excel, save the file as “CSV UTF-8”)";

/**
 * The text of a contacts file, whichever way it was saved: UTF-8, Excel's "Unicode Text" (UTF-16), or
 * Excel's plain "CSV", which on Windows is Windows-1252 and read as UTF-8 turns José into Jos\uFFFD.
 * The mark in front (\uFEFF) stays, and a Windows-1252 file gains one, so a sheet written back opens right in Excel.
 */
export function decodeCsv(bytes: Uint8Array): string {
  const read = (encoding: string, fatal = false) => new TextDecoder(encoding, { fatal, ignoreBOM: true }).decode(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return read("utf-16le");
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return read("utf-16be");
  try {
    return read("utf-8", true);
  } catch {
    // UTF-8 with a damaged letter or two is still UTF-8: read any other way, every name in it would be garbled.
    const text = read("utf-8");
    const lost = text.match(/\uFFFD/g)?.length ?? 0;
    const good = text.match(/[^\p{ASCII}\uFFFD]/gu)?.length ?? 0;
    return text.startsWith("\uFEFF") || good > lost ? text : `\uFEFF${read("windows-1252")}`;
  }
}

/** RFC 4180 CSV with a sniffed delimiter. Keeps what's needed to write the file back the same way. */
export function parseCsv(text: string) {
  const bom = text.startsWith("﻿");
  if (bom) text = text.slice(1);
  const eol = /\r\n/.test(text) ? "\r\n" : "\n";
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const delim = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const).sort((x, y) => y[1] - x[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  // Blank rows go; `at` keeps each row's number as the spreadsheet shows it.
  const kept = rows.map((cells, i) => ({ cells, at: i + 1 })).filter((r) => r.cells.some((c) => c.trim() !== ""));
  return { rows: kept.map((r) => r.cells), at: kept.map((r) => r.at), delim, bom, eol };
}

// Text copied from a phone or a web page can carry marks nobody sees (text direction, zero-width
// spaces) and full-width digits and + signs.
const plain = (cell: unknown) => String(cell ?? "").normalize("NFKC").replace(/\p{Cf}/gu, "").trim();

/** Digits with country code (WhatsApp's form), or a reason the number can't be used. */
export function normalizePhone(raw: unknown, cc = "91"): { phone: string; problem: string } {
  const text = plain(raw);
  if (!text) return { phone: "", problem: NO_NUMBER };
  if (/e\+?\d/i.test(text)) return { phone: "", problem: `"${text}" was mangled by the spreadsheet (format the column as text)` };
  // A + or 00 in front says the country code is there. Whatever stands before it (an apostrophe, a
  // bracket, "tel:") must not hide it: a Singapore number would get 91 and go to a stranger in India.
  const international = /^[^\d+]*(\+|00)/.test(text);
  let digits = text.replace(/\D/g, "");
  if (international) digits = digits.replace(/^00/, "");
  else {
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 10) digits = cc + digits;
  }
  // A + after a digit ("Phone 2: +65…", two numbers in one cell): which digits are theirs is a guess.
  const unclear = /\d.*\+/s.test(text);
  // With a + it's already international: Singapore or Denmark numbers are only 10 digits in all.
  if (unclear || digits.length < (international ? 8 : 11) || digits.length > 15) return { phone: "", problem: `"${text}" doesn't look like a WhatsApp number` };
  return { phone: digits, problem: "" };
}

export interface Contact {
  /** How the film addresses them. */
  name: string;
  /** Digits with country code; "" when the row can't be used. */
  phone: string;
  /** Why the row is left out; "" when it is fine. */
  problem: string;
  /** The row's number in the file, as a spreadsheet shows it. */
  row: number;
  /** The number as the file has it, to find a row that was left out. */
  written: string;
}

const words = (list: string) => new Set(list.split(" "));
// A heading is read word by word, so "Customer Name", "customer_name" and "Name of the client" all
// count, and "Project Name", "Last Name" or "Phone 1 - Label" don't: every word has to be known.
const PEOPLE = words("customer client guest recipient person contact member friend family party relative buyer homeowner owner partner architect designer vendor dealer supplier employee staff");
// Those that mean the person even without "name" (a "Designer" column may be whoever looks after them).
const PERSON = words("customer client guest recipient person contact member friend party buyer homeowner to");
const COMPANY = words("company business firm studio shop organisation organization");
const FILLER = words("the of their your to for s");
const NAME_FILLER = words("full first given display saved greeting preferred");
const PHONE = words("phone mobile whatsapp cell cellphone telephone tel ph mob contact");
const PHONE_FILLER = words("no nos num number numbers 1 value primary main");

const headingWords = (heading: string) =>
  heading
    .replace(/whats\s?app/gi, "whatsapp")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (w === "names" || PEOPLE.has(w.replace(/s$/, "")) ? w.replace(/s$/, "") : w));

/** How surely a heading is the name's: 1 "Name", 2 "Customer Name", 3 "Customer", 4 "Company Name"; 0 when it isn't. */
function nameHeading(heading = ""): number {
  const all = headingWords(heading).map((w) => (/^(full|first)name$/.test(w) ? "name" : w));
  const only = (...sets: Set<string>[]) => all.every((w) => w === "name" || sets.some((set) => set.has(w)));
  if (all.includes("name")) return only(NAME_FILLER) ? 1 : only(NAME_FILLER, PEOPLE, FILLER) ? 2 : only(COMPANY) ? 4 : 0;
  if (!all.length) return 0;
  return only(PERSON, FILLER) && all.some((w) => PERSON.has(w)) ? 3 : only(COMPANY) ? 4 : 0;
}

function phoneHeading(heading = ""): boolean {
  const all = headingWords(heading);
  if (all.join(" ") === "number") return true;
  return all.some((w) => PHONE.has(w)) && all.every((w) => PHONE.has(w) || PHONE_FILLER.has(w) || PEOPLE.has(w) || FILLER.has(w));
}

// A number a spreadsheet turned into 9.87E+11 counts, so its row says what happened to it.
const looksLikePhone = (cell = "") => /^(['‘’(\s]*[+\d][\d\s().-]{6,}|\d(\.\d+)?e\+\d+)$/i.test(plain(cell));
// A serial number, an amount or a phone number is never someone's name.
const looksLikeName = (cell = "") => /\p{L}|\p{Extended_Pictographic}/u.test(cell) && !looksLikePhone(cell);

/**
 * Contacts from a CSV file or typed lines. With a header row the name and phone
 * columns are used; without one, each line is "name, number" in either order.
 * Where the file doesn't say which column holds the names, its rows are left out
 * (`NO_NAME_COLUMN`): a wrong guess would greet someone by their city.
 * A number listed twice is used once.
 */
export function parseContacts(text: string, cc = "91"): Contact[] {
  const { rows, at: rowNumbers } = parseCsv(text);
  if (!rows.length) return [];
  const usable = (cell = "") => looksLikePhone(cell) && !normalizePhone(cell, cc).problem;
  // The number in a line without a heading to go by: a date can look like one too.
  const phoneIn = (cells: string[]) => {
    const good = cells.findIndex((c) => usable(c));
    return good >= 0 ? good : cells.findIndex((c) => looksLikePhone(c));
  };

  const heading = rows[0]!;
  const hasHeader = !heading.some((c) => looksLikePhone(c)) && heading.some((h) => phoneHeading(h) || [1, 2].includes(nameHeading(h)));
  const body = rows.slice(hasHeader ? 1 : 0);
  const columns = Array.from({ length: Math.max(...rows.map((r) => r.length)) }, (_, i) => i);

  let phoneAt = -1;
  let nameAt = -1;
  let unclear = false;
  if (hasHeader) {
    // "Contact" may hold names, so a column with numbers in it comes first.
    const phones = columns.filter((i) => phoneHeading(heading[i]));
    phoneAt = phones.find((i) => body.some((r) => looksLikePhone(r[i]))) ?? phones.find((i) => !nameHeading(heading[i])) ?? -1;
    if (!phones.length) {
      // Only when there is one it can be: an order number must never be taken for a phone.
      const likely = columns.filter((i) => body.some((r) => usable(r[i])));
      if (likely.length === 1) phoneAt = likely[0]!;
    }
    const names = columns.filter((i) => i !== phoneAt && nameHeading(heading[i])).sort((a, b) => nameHeading(heading[a]) - nameHeading(heading[b]) || a - b);
    nameAt = names.find((i) => body.some((r) => looksLikeName(r[i]))) ?? names[0] ?? -1;
    unclear = nameAt < 0;
  } else {
    // When every line has its number in the same place, the names are in one place too, so a line
    // without one is left out instead of taking the next words along.
    const places = new Set(body.map(phoneIn).filter((i) => i >= 0));
    if (places.size === 1) {
      phoneAt = [...places][0]!;
      const lines = body.filter((r) => looksLikePhone(r[phoneAt]));
      const named = (i: number) => lines.filter((r) => looksLikeName(r[i])).length;
      const written = columns.filter((i) => i !== phoneAt && named(i));
      // A note beside one or two of them is not a second column of words.
      const mostly = written.filter((i) => named(i) > lines.length / 2);
      const names = mostly.length ? mostly : written;
      nameAt = names[0] ?? -1;
      unclear = names.length > 1;
    }
  }
  const eitherOrder = !hasHeader && phoneAt < 0;

  const seen = new Set<string>();
  return body.map((cells, i) => {
    const at = eitherOrder ? phoneIn(cells) : phoneAt;
    const written = (cells[at] ?? "").trim();
    const rawName = eitherOrder ? cells.find((c, j) => j !== at && looksLikeName(c)) : cells[nameAt];
    const name = !unclear && looksLikeName(rawName) ? cleanText(rawName, LIMITS.nameMax) : "";
    let { phone, problem } = normalizePhone(written, cc);
    if (!problem && unclear) problem = NO_NAME_COLUMN;
    // Excel's plain CSV writes ? for each letter it can't hold (Telugu, Hindi, emoji): those can't be got back.
    if (!problem && /\?\?|\uFFFD/.test(rawName ?? "")) problem = LETTERS_LOST;
    if (!problem && !name) problem = "no name";
    if (!problem && seen.has(phone)) problem = "listed twice";
    if (!problem) seen.add(phone);
    return { name, phone: problem ? "" : phone, problem, row: rowNumbers[i + (hasHeader ? 1 : 0)]!, written };
  });
}

/**
 * The same people as a CSV file that parseContacts reads back, for sending to them another day.
 * The space in each number makes a spreadsheet keep it as text, not turn it into 9.19E+11.
 */
export function contactsCsv(list: Pick<Contact, "name" | "phone">[]): string {
  const cell = (s: string) => (/[",;\t\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const number = (digits: string) => {
    const at = digits.length > 10 ? -10 : -5;
    return `+${digits.slice(0, at)} ${digits.slice(at)}`;
  };
  return `\uFEFF${["name,phone", ...list.map((p) => `${cell(p.name)},${number(p.phone)}`)].join("\r\n")}\r\n`;
}

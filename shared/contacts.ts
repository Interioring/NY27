// Reading a list of contacts: CSV files, typed lines and phone numbers. Used by the
// bulk send page (/send), the sender server and the operator's scripts.
import { cleanText, LIMITS } from "./greeting.ts";

/** The most people one send goes to. The sender server holds the same line. */
export const MAX_CONTACTS = 100;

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
  return { rows: rows.filter((r) => r.some((c) => c.trim() !== "")), delim, bom, eol };
}

/** Digits with country code (WhatsApp's form), or a reason the number can't be used. */
export function normalizePhone(raw: unknown, cc = "91"): { phone: string; problem: string } {
  const text = String(raw ?? "").trim();
  if (!text) return { phone: "", problem: "no phone number" };
  if (/e\+?\d/i.test(text)) return { phone: "", problem: `"${text}" was mangled by the spreadsheet (format the column as text)` };
  const international = text.startsWith("+") || text.startsWith("00");
  let digits = text.replace(/^00/, "").replace(/\D/g, "");
  if (!international) {
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 10) digits = cc + digits;
  }
  // With a + it's already international: Singapore or Denmark numbers are only 10 digits in all.
  if (digits.length < (international ? 8 : 11) || digits.length > 15) return { phone: "", problem: `"${text}" doesn't look like a WhatsApp number` };
  return { phone: digits, problem: "" };
}

export interface Contact {
  /** How the film addresses them. */
  name: string;
  /** Digits with country code; "" when the row can't be used. */
  phone: string;
  /** Why the row is left out; "" when it is fine. */
  problem: string;
}

const NAME_HEADERS = ["name", "recipient", "recipient name", "their name", "to", "first name", "full name"];
const PHONE_HEADERS = ["phone", "mobile", "number", "whatsapp", "phone number", "mobile number", "whatsapp number", "contact", "phone 1 - value"];
// A number a spreadsheet turned into 9.87E+11 counts, so its row says what happened to it.
const looksLikePhone = (cell: string) => /^([+\d][\d\s().-]{6,}|\d(\.\d+)?e\+\d+)$/i.test(cell.trim());

/**
 * Contacts from a CSV file or typed lines. With a header row the name and phone
 * columns are used; without one, each line is "name, number" in either order.
 * A number listed twice is used once.
 */
export function parseContacts(text: string, cc = "91"): Contact[] {
  const { rows } = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0]!.map((h) => h.trim().toLowerCase());
  const hasHeader = !rows[0]!.some(looksLikePhone) && header.some((h) => PHONE_HEADERS.includes(h));
  const nameAt = header.findIndex((h) => NAME_HEADERS.includes(h));
  const phoneAt = header.findIndex((h) => PHONE_HEADERS.includes(h));
  const seen = new Set<string>();
  return rows.slice(hasHeader ? 1 : 0).map((cells) => {
    const at = hasHeader ? phoneAt : cells.findIndex(looksLikePhone);
    const rawPhone = at >= 0 ? (cells[at] ?? "") : "";
    const rawName = hasHeader && nameAt >= 0 ? (cells[nameAt] ?? "") : (cells.find((c, i) => i !== at && c.trim() && !looksLikePhone(c)) ?? "");
    const name = cleanText(rawName, LIMITS.nameMax);
    let { phone, problem } = normalizePhone(rawPhone, cc);
    if (!problem && !name) problem = "no name";
    if (!problem && seen.has(phone)) problem = "listed twice";
    if (!problem) seen.add(phone);
    return { name, phone: problem ? "" : phone, problem };
  });
}

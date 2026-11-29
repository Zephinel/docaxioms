// Line endings. The core is a copy compared byte for byte, so it is kept LF by a .gitattributes of its own folder.
// Everything a project writes itself reads CRLF as LF where its text is compared or measured.
import { createHash } from "node:crypto";

/** The one file of docaxioms in the core folder that is not part of the core, and what it holds. */
export const ATTRIBUTES_FILE = ".gitattributes";
export const ATTRIBUTES = "* text eol=lf\n";

/** CRLF as LF, in text; a lone CR stays. */
export const toLf = (text) => text.replace(/\r\n/g, "\n");

/** The SHA-256 of bytes as they are, and with CRLF as LF. latin1 keeps every other byte as it is. */
export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const sha256Lf = (bytes) => sha256(Buffer.from(toLf(bytes.toString("latin1")), "latin1"));

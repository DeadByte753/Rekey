import type { Challenge } from "../types.ts";
import { pick } from "../derive.ts";

const CAESAR_NOTES = [
  "Good morning. The kettle is fixed. Your flag is FLAG. Please keep it to yourself.",
  "Meeting moved to Tuesday. Bring biscuits. The flag for this week is FLAG and nobody else has it.",
  "The spare key is under the blue pot. The flag you want is FLAG so write it down.",
];

function shiftLetters(text: string, by: number): string {
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + by) % 26) + base);
  });
}

type Layer = (text: string) => string;
const base64: Layer = (text) => Buffer.from(text).toString("base64");
const hex: Layer = (text) => Buffer.from(text).toString("hex");
const reverse: Layer = (text) => [...text].reverse().join("");

// Only orders where each step gives itself away: "=" at the front means
// reversed base64, and "}" at the front means the reversed flag. Reversed hex
// looks just like normal hex, so no order here ever shows it.
const LAYER_ORDERS: Layer[][] = [
  [base64, reverse, hex],
  [hex, base64, reverse],
  [reverse, hex, base64],
  [reverse, base64, hex],
];

export const caesar: Challenge = {
  slug: "caesar",
  title: "Shifted letters",
  category: "crypto",
  difficulty: "easy",
  points: 50,
  brief: [
    "Someone left a note, but every letter has been moved the same number of places along the alphabet. Digits, spaces and punctuation were left alone.",
    "Work out how far the letters moved and shift them back. The note contains your flag. Copy it exactly, because the letters inside the braces were shifted too.",
  ],
  hint: "Flags always start with the same four capital letters. Find the word just before the opening brace and count how far its first letter has moved from the F it should be.",
  lesson:
    "A shift cipher has only 25 possible keys, so anyone can try them all in seconds, and one known word gives the key away immediately. Real software should use a modern, reviewed algorithm such as AES-GCM through a well known library, never a home-made scheme.",
  material: ({ seed, flag }) =>
    shiftLetters(
      CAESAR_NOTES[pick(seed, "note", CAESAR_NOTES.length)].replace("FLAG", () => flag),
      1 + pick(seed, "shift", 25),
    ),
};

export const layers: Challenge = {
  slug: "layers",
  title: "Wrapped three times",
  category: "crypto",
  difficulty: "easy",
  points: 100,
  brief: [
    "This text is your flag after three changes, one on top of the other: it was written in base64, written in hexadecimal, and reversed. Each was done once, but you are not told the order.",
    "Undo them one at a time, starting with the last one applied. Look closely at the text after every step, because its shape tells you what to undo next.",
  ],
  hint: "Hexadecimal only uses 0 to 9 and a to f. Base64 mixes upper and lower case and often ends with one or two equals signs. If you see something at the front that belongs at the end, reverse the text.",
  lesson:
    "Encoding changes how data is written, not who can read it, so no key was needed to undo any of these steps. Developers should never use base64 or hex to hide passwords or tokens. If something must stay secret, encrypt it or do not send it at all.",
  material: ({ seed, flag }) =>
    LAYER_ORDERS[pick(seed, "order", LAYER_ORDERS.length)].reduce((text, layer) => layer(text), flag),
};

const XOR_ENDINGS = [
  " is the flag. The rest of this message is only here to make it longer.",
  " is what you came for. Destroy this note once you have read it.",
  " opens the last door. Do not send it over the radio again.",
];

export const xor: Challenge = {
  slug: "xor",
  title: "Five-byte key",
  category: "crypto",
  difficulty: "medium",
  points: 200,
  brief: [
    "This message was encrypted by XORing it with a key that is five bytes long. When the key runs out it starts again from the beginning, so byte 1 and byte 6 of the message use the same key byte. The result is written in hexadecimal, two characters per byte.",
    "You do not have the key, but you do know one thing: the message begins with your flag, and you know how every flag begins. Recover the key and decrypt the message.",
  ],
  hint: "XOR undoes itself: if message XOR key = ciphertext, then ciphertext XOR message = key. You already know the first five characters of the message. The key is five lowercase letters, so you will recognise it when you have it.",
  lesson:
    "Reusing a short key means that any part of the message an attacker can guess reveals the key, and the key then reveals everything else. Developers should use an authenticated cipher such as AES-GCM or ChaCha20-Poly1305 from a trusted library, with a random key and a fresh nonce for every message.",
  material: ({ seed, flag }) => {
    const key = Buffer.from([0, 1, 2, 3, 4].map((i) => 97 + pick(seed, `key:${i}`, 26)));
    const text = flag + XOR_ENDINGS[pick(seed, "ending", XOR_ENDINGS.length)];
    const encrypted = Buffer.from(text).map((byte, i) => byte ^ key[i % key.length]);
    return Buffer.from(encrypted).toString("hex");
  },
};

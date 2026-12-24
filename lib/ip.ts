import { isIP } from "node:net";

/**
 * The visitor's address as a rate limit key, from the X-Forwarded-For header.
 *
 * Each proxy adds the address it was called from to the end of that header, and
 * a visitor can put anything at the start. So only the entry added by the
 * outermost of our own `proxies` can be believed, counted from the end.
 */
export function clientKey(forwardedFor: string | null, proxies = 1): string {
  const hops = (forwardedFor ?? "").split(",").map((hop) => hop.trim());
  const hop = hops.at(-proxies) ?? hops[0];
  const address = hop
    .replace(/^\[(.*)\](:\d+)?$/, "$1") // [v6]:port
    .replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1") // v4:port
    .replace(/%.*$/, "") // v6%zone
    .replace(/^::ffff:(?=\d+\.)/i, ""); // v4 written as v6
  const version = isIP(address);
  if (version === 4) return address;
  if (version === 6) return network64(address);
  return "unknown";
}

/** One home or server gets a whole /64 of IPv6, so that counts as one visitor. */
function network64(address: string): string {
  const [head, tail] = address.toLowerCase().split("::");
  const groups = (part: string | undefined) => (part ? part.split(":") : []);
  const start = groups(head);
  const end = groups(tail);
  // An IPv4 ending fills two groups. Its value is past the first four.
  const used = start.length + end.length + (address.includes(".") ? 1 : 0);
  const zeros = tail === undefined ? [] : Array<string>(8 - used).fill("0");
  const first = [...start, ...zeros, ...end].slice(0, 4);
  return `${first.map((group) => parseInt(group, 16).toString(16)).join(":")}::/64`;
}

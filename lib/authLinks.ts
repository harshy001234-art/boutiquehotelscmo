export function loginDestination(value: unknown) {
  return typeof value === "string" && /^\/[a-z0-9/_-]*(\?[a-z0-9=&_-]*)?$/i.test(value) && !value.startsWith("//")
    ? value
    : "/dashboard";
}

export function emailLinkCode(url: string) {
  return new URLSearchParams(new URL(url).hash.slice(1)).get("code") || "";
}

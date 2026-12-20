// Next CalVer release tag, YYYY.MM.MICRO (https://calver.org): MICRO counts releases within the UTC month
// and resets each month. Usage: git tag -l | node scripts/next-version.mjs
export function nextVersion(tags, date = new Date()) {
  const prefix = `v${date.getUTCFullYear()}.${date.getUTCMonth() + 1}.`;
  const micros = tags
    .filter((t) => t.startsWith(prefix) && /^\d+$/.test(t.slice(prefix.length)))
    .map((t) => +t.slice(prefix.length));
  return prefix + (micros.length ? Math.max(...micros) + 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  console.log(nextVersion(input.split('\n').map((t) => t.trim()).filter(Boolean)));
}

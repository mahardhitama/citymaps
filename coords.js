// Format a lat/lon pair as decimal degrees ("DD") or degrees-minutes-seconds ("DMS").
export function formatCoords(lat, lon, format = 'DD') {
  const hemi = (v, pos, neg) => (v < 0 ? neg : pos);
  if (format === 'DD') return `${Math.abs(lat).toFixed(4)}° ${hemi(lat, 'N', 'S')}, ${Math.abs(lon).toFixed(4)}° ${hemi(lon, 'E', 'W')}`;
  const dms = (v) => {
    const tenths = Math.round(Math.abs(v) * 36000); // whole tenths of a second, so 59.95" carries into the minute
    const d = Math.floor(tenths / 36000), m = Math.floor((tenths % 36000) / 600), s = (tenths % 600) / 10;
    return `${d}°${String(m).padStart(2, '0')}′${s.toFixed(1).padStart(4, '0')}″`;
  };
  return `${dms(lat)} ${hemi(lat, 'N', 'S')}, ${dms(lon)} ${hemi(lon, 'E', 'W')}`;
}

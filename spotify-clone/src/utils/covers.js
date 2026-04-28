export function coverStyle(item) {
  if (!item) return undefined;
  if (item.coverUrl) {
    return {
      backgroundImage: `url("${item.coverUrl.replace(/"/g, '%22')}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  if (item.coverGradient || item.avatarGradient) {
    return { background: item.coverGradient || item.avatarGradient };
  }
  return undefined;
}

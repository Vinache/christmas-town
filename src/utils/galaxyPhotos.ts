import type { GalaxyPhotoItem, Resident, TownSnapshot } from '../types/town';

export function collectGalaxyPhotos(snapshot: TownSnapshot | null | undefined): GalaxyPhotoItem[] {
  if (!snapshot) return [];
  const residentMap = new Map<string, Resident>();
  snapshot.residents.forEach((r) => residentMap.set(r.id, r));
  const list: GalaxyPhotoItem[] = [];

  snapshot.memories.forEach((m) => {
    if (!m.imageUrl) return;
    const author = m.authorId ? residentMap.get(m.authorId) : undefined;
    list.push({
      id: `mem-${m.id}`,
      imageUrl: m.imageUrl,
      title: m.title,
      caption: m.story,
      authorName: m.authorName,
      authorRealName: author?.realName || undefined,
      city: m.locationName || m.locationCity || author?.checkinCity,
      date: m.memoryDate,
      sourceLabel: '共同回忆墙',
    });
  });

  snapshot.residents.forEach((r) => {
    if (!r.photoUrl) return;
    list.push({
      id: `res-${r.id}`,
      imageUrl: r.photoUrl,
      title: `${r.nickname} 的拍立得`,
      caption: r.photoCaption || r.bioMessage,
      authorName: r.nickname,
      authorRealName: r.realName || undefined,
      city: r.checkinCity,
      date: r.createdAt.slice(0, 10),
      sourceLabel: '居民拍立得',
    });
  });

  snapshot.treeMessages.forEach((tm) => {
    if (!tm.imageUrl) return;
    if (tm.unlockAt && new Date(tm.unlockAt).getTime() > Date.now()) return;
    const author = tm.authorId ? residentMap.get(tm.authorId) : undefined;
    list.push({
      id: `msg-${tm.id}`,
      imageUrl: tm.imageUrl,
      title: tm.memoryTag || '树上回忆挂球',
      caption: tm.content,
      authorName: tm.authorName,
      authorRealName: author?.realName || undefined,
      city: author?.checkinCity,
      date: tm.createdAt.slice(0, 10),
      sourceLabel: '树上挂球附图',
    });
  });

  return list;
}

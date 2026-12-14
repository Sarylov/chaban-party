export function download(deck) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(deck)], { type: 'application/json' }));
  a.download = 'Чабан Пати — колода.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export async function resizePhoto(file) {
  if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || file.size > 20000000)
    throw Error();
  const img = await createImageBitmap(file),
    can = document.createElement('canvas');
  can.width = 360;
  can.height = 480;
  const scale = Math.max(can.width / img.width, can.height / img.height),
    w = img.width * scale,
    h = img.height * scale;
  can.getContext('2d').drawImage(img, (360 - w) / 2, (480 - h) / 2, w, h);
  img.close();
  return can.toDataURL('image/jpeg', 0.84);
}

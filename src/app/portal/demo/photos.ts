import type { Guardian, Staff, Student } from './types';
export type PhotoKind = 'students' | 'guardians' | 'staff';
/** Fictional AI-generated placeholders, reused across demo records, not identities. */
export function profilePhoto(kind: PhotoKind, person: { photoUrl?: string; gender?: string; relationship?: string; title?: string }) {
  if (person.photoUrl) return person.photoUrl;
  const female = person.gender ? person.gender === 'FEMALE' : ['Mother','Aunt'].includes(person.relationship ?? '') || ['Mrs.','Miss','Ms.'].includes(person.title ?? '');
  return `/demo-portraits/${kind === 'students' ? (female ? 'pupil-girl' : 'pupil-boy') : (female ? 'adult-woman' : 'adult-man')}.jpg`;
}
export type PhotoPerson = Student | Guardian | Staff;

/** Decode and crop locally; re-encoding strips EXIF metadata and bounds storage. */
export async function prepareProfilePhoto(file: File): Promise<string> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP photograph.');
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose a photograph no larger than 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve,reject) => { image.onload=()=>resolve();image.onerror=()=>reject(new Error('This file could not be read as a photograph.'));image.src=url; });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40000000) throw new Error('Choose a smaller image (up to 40 megapixels).');
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Photo processing is not available in this browser.');
    const edge=Math.min(image.naturalWidth,image.naturalHeight);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
    ctx.drawImage(image,(image.naturalWidth-edge)/2,(image.naturalHeight-edge)/2,edge,edge,0,0,256,256);
    const encoded=canvas.toDataURL('image/jpeg',0.82);
    if (!encoded.startsWith('data:image/jpeg;') || encoded.length > 120000) throw new Error('This photograph is too large to store. Choose a simpler image.');
    return encoded;
  } finally { URL.revokeObjectURL(url); }
}

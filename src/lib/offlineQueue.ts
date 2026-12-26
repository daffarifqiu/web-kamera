// Lokasi: src/lib/offlineQueue.ts

export interface QueuedPhoto {
  id: string;
  slug: string;
  eventId: string;
  sessionToken: string;
  guestName?: string;
  filterUsed: string;
  originalBlob: Blob;
  previewBlob: Blob;
  createdAt: number;
  retryCount: number;
}

const DB_NAME = 'dispo_cam_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'photo_queue';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB tidak didukung di browser ini'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_slug', 'slug', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB'));
  });
}

function notifyQueueChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dispo-queue-updated'));
  }
}

export async function addPhotoToQueue(
  photo: Omit<QueuedPhoto, 'createdAt' | 'retryCount'>
): Promise<void> {
  const db = await openDatabase();
  const record: QueuedPhoto = {
    ...photo,
    createdAt: Date.now(),
    retryCount: 0,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan foto ke antrean offline'));
  });

  notifyQueueChanged();
}

export async function getAllQueuedPhotos(slug?: string): Promise<QueuedPhoto[]> {
  const db = await openDatabase();

  return new Promise<QueuedPhoto[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);

    const request = slug
      ? store.index('by_slug').getAll(IDBKeyRange.only(slug))
      : store.getAll();

    request.onsuccess = () => {
      const items = (request.result as QueuedPhoto[]) || [];
      items.sort((a, b) => a.createdAt - b.createdAt);
      resolve(items);
    };

    request.onerror = () => reject(request.error || new Error('Gagal membaca antrean offline'));
  });
}

export async function removeQueuedPhoto(id: string): Promise<void> {
  const db = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus item dari antrean'));
  });

  notifyQueueChanged();
}

export async function incrementRetryCount(id: string): Promise<void> {
  const db = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as QueuedPhoto | undefined;
      if (existing) {
        existing.retryCount += 1;
        store.put(existing);
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal memperbarui hitungan retry'));
  });
}
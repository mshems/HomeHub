/**
 * Stands in for the Firebase products that VueFire imports but the app does not use, which would
 * otherwise be downloaded with it. See `vite.config.ts`.
 */
const unused = () => {
  throw new Error('This Firebase product is left out of the app. See vite.config.ts.')
}

// Firestore. VueFire checks whether values are instances of these.
export class Timestamp {}
export class GeoPoint {}
export class Bytes {}
export {
  unused as getDoc,
  unused as getDocFromServer,
  unused as getDocs,
  unused as getDocsFromServer,
  unused as getFirestore,
  unused as onSnapshot,
  unused as queryEqual,
  unused as refEqual,
  // Storage
  unused as deleteObject,
  unused as getDownloadURL,
  unused as getMetadata,
  unused as getStorage,
  unused as updateMetadata,
  unused as uploadBytesResumable,
  // App Check
  unused as CustomProvider,
  unused as initializeAppCheck,
  unused as onTokenChanged
}

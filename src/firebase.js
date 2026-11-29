// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import {
  getFirestore,
  connectFirestoreEmulator
} from "firebase/firestore";
import {
  getFunctions,
  connectFunctionsEmulator
} from "firebase/functions";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider
} from "firebase/app-check";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDHIHCJ7OS4DnW2jJ1Pq_LfM2eJLv3NMfw",
  authDomain: "avaliacao-app-60b81.firebaseapp.com",
  projectId: "avaliacao-app-60b81",
  storageBucket: "avaliacao-app-60b81.firebasestorage.app",
  messagingSenderId: "878995564114",
  appId: "1:878995564114:web:92a547c41547ccfa40218b",
  measurementId: "G-VB64VC1H0Y"
};

const usarEmuladores = import.meta.env.DEV && import.meta.env.VITE_USAR_EMULADORES !== "false";

const configuracaoLocal = {
  apiKey: "demo-api-key",
  authDomain: "demo-avaliacao.firebaseapp.com",
  projectId: "demo-avaliacao",
  appId: "demo-app-id"
};

export const app = initializeApp(
  usarEmuladores ? configuracaoLocal : firebaseConfig
);
function prepararAppCheck() {
  const siteKey = import.meta.env.VITE_APPCHECK_SITE_KEY;

  if (usarEmuladores || !siteKey) return null;

  if (
    import.meta.env.DEV &&
    import.meta.env.VITE_APPCHECK_DEBUG === "true"
  ) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  return initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true
  });
}

export const appCheck = prepararAppCheck();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "us-central1");

if (usarEmuladores) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
} else {
  getAnalytics(app);
}



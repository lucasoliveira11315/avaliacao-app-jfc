// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore"; // 1. Importamos o Firestore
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const db = getFirestore(app); // 2. Inicializamos o banco e exportamos a variável 'db'
export const auth = getAuth(app);
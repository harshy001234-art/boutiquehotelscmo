"use client";
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, getFirestore, onSnapshot, setDoc, type Firestore } from "firebase/firestore";
import { firebaseEnabled, getFirebaseApp } from "./firebase";

/** The blog still lives in Firestore (public pages read it through Firestore's REST API). */
let fsdb: Firestore | null = null;
function getDb(): Firestore | null {
  if (!firebaseEnabled || typeof window === "undefined") return null;
  fsdb ||= getFirestore(getFirebaseApp()!);
  return fsdb;
}
import { compressImage } from "./photos";
import type { BlogPost } from "./blogCms";

/* Admin-side reads/writes for posts/{id} and posts/{id}/images/{imgId}.
   In demo mode (no Firebase) posts live in this browser only, so the editor can still be tried. */
const LOCAL = "bhcmo-admin-posts";
const readLocal = (): BlogPost[] => { try { return JSON.parse(localStorage.getItem(LOCAL) || "[]"); } catch { return []; } };
const writeLocal = (v: BlogPost[]) => { try { localStorage.setItem(LOCAL, JSON.stringify(v)); } catch {} };
const clean = <T extends object>(o: T) => JSON.parse(JSON.stringify(o)) as T; // drops undefined

export const newPostId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function useAllPosts() {
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const db = getDb();
    if (!db) { setPosts(readLocal()); return; }
    return onSnapshot(collection(db, "posts"), (s) => setPosts(s.docs.map((d) => ({ ...(d.data() as BlogPost), id: d.id }))), (e) => setError(e.code === "permission-denied" ? "This account can't manage the blog." : e.message));
  }, []);
  return { posts, error };
}

export async function loadPost(id: string): Promise<BlogPost | null> {
  const db = getDb();
  if (!db) return readLocal().find((p) => p.id === id) ?? null;
  const s = await getDoc(doc(db, "posts", id));
  return s.exists() ? ({ ...(s.data() as BlogPost), id: s.id }) : null;
}

export async function savePost(p: BlogPost) {
  const db = getDb();
  if (!db) { writeLocal([...readLocal().filter((x) => x.id !== p.id), p]); return; }
  const { id, ...rest } = p;
  await setDoc(doc(db, "posts", id), clean(rest));
}

export async function deletePost(id: string) {
  const db = getDb();
  if (!db) { writeLocal(readLocal().filter((x) => x.id !== id)); return; }
  const imgs = await getDocs(collection(db, "posts", id, "images"));
  await Promise.all(imgs.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "posts", id));
}

/** Compress and store an image for a post. Returns its id and a preview URL. */
export async function uploadPostImage(postId: string, file: File, alt = "", max = 1600): Promise<{ id: string; preview: string }> {
  const data = await compressImage(file, max);
  const id = `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const db = getDb();
  if (db) await setDoc(doc(db, "posts", postId, "images", id), { data, alt, createdAt: new Date().toISOString() });
  else { try { localStorage.setItem(`bhcmo-admin-img-${id}`, data); } catch {} }
  return { id, preview: data };
}

/** Preview source for an image in the editor (works before the post is published). */
export async function imagePreview(postId: string, imgId: string): Promise<string | null> {
  const db = getDb();
  if (!db) { try { return localStorage.getItem(`bhcmo-admin-img-${imgId}`); } catch { return null; } }
  const s = await getDoc(doc(db, "posts", postId, "images", imgId));
  return s.exists() ? (s.data().data as string) : null;
}

/** Ask the server to refresh the public blog pages right away. */
export async function refreshPublicBlog(token: string | null, slugs: string[]) {
  if (!token) return;
  await fetch("/api/blog/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: token, slugs }) }).catch(() => undefined);
}

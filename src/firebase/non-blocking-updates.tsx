
'use client';
    
import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  writeBatch,
  CollectionReference,
  DocumentReference,
  SetOptions,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/**
 * @fileoverview This file provides a suite of "non-blocking" Firestore write functions.
 *
 * "Non-blocking" means these functions initiate a write operation and then immediately
 * return a Promise, without using `await`. They handle errors via a `.catch()` block
 * that emits a specialized `FirestorePermissionError` through a global event emitter.
 *
 * This pattern is crucial for creating an optimistic UI. The application can update the
 * local UI state instantly, assuming the write will succeed, while the actual database
d * operation happens in the background. If it fails, the global error listener is
 * notified, which can then trigger UI updates (like showing an error toast or reverting
 * the optimistic change).
 */

/**
 * Initiates a `setDoc` operation for a document reference without awaiting the result.
 * This is useful for creating or overwriting a document optimistically.
 *
 * @param {DocumentReference} docRef - The reference to the document to set.
 * @param {any} data - The data to write to the document.
 * @param {SetOptions} [options] - Options for the set operation (e.g., `{ merge: true }`).
 */
export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options?: SetOptions) {
  setDoc(docRef, data, options || {}).catch(async (error) => {
    // The `async` keyword on the catch block is critical. It ensures that the
    // `FirestorePermissionError` is fully constructed before being emitted,
    // as error construction itself can be an async process.
    const contextualError = new FirestorePermissionError({
      path: docRef.path,
      operation: options && 'merge' in options ? 'update' : 'create',
      requestResourceData: data,
    });
    errorEmitter.emit('permission-error', contextualError);
  })
  // Execution continues immediately without waiting for the database write to complete.
}


/**
 * Initiates an `addDoc` operation for a collection reference without awaiting the result.
 * Returns a Promise that resolves with the new DocumentReference, but it's typically not awaited.
 *
 * @param {CollectionReference} colRef - The reference to the collection to add a document to.
 * @param {any} data - The data for the new document.
 * @returns {Promise<DocumentReference>} A promise that resolves with the reference to the newly created document.
 */
export function addDocumentNonBlocking(colRef: CollectionReference, data: any): Promise<DocumentReference> {
  const promise = addDoc(colRef, data)
    .catch(async (error) => {
      const contextualError = new FirestorePermissionError({
        path: colRef.path,
        operation: 'create',
        requestResourceData: data,
      });
      errorEmitter.emit('permission-error', contextualError);
      // Ensure the promise chain rejects so callers who do choose to await can handle it.
      throw contextualError;
    });
  return promise;
}


/**
 * Initiates an `updateDoc` operation for a document reference without awaiting the result.
 *
 * @param {DocumentReference} docRef - The reference to the document to update.
 * @param {any} data - An object containing the fields and values to update.
 */
export function updateDocumentNonBlocking(docRef: DocumentReference, data: any) {
  updateDoc(docRef, data)
    .catch(async (error) => {
      const contextualError = new FirestorePermissionError({
        path: docRef.path,
        operation: 'update',
        requestResourceData: data,
      });
      errorEmitter.emit('permission-error', contextualError);
    });
}


/**
 * Initiates a `deleteDoc` operation for a document reference without awaiting the result.
 *
 * @param {DocumentReference} docRef - The reference to the document to delete.
 */
export function deleteDocumentNonBlocking(docRef: DocumentReference) {
  deleteDoc(docRef)
    .catch(async (error) => {
      const contextualError = new FirestorePermissionError({
        path: docRef.path,
        operation: 'delete',
      });
      errorEmitter.emit('permission-error', contextualError);
    });
}

/**
 * Initiates a non-blocking deletion of all documents in a collection.
 * It first fetches all documents and then deletes them in a single batch operation.
 *
 * @param {CollectionReference} collectionRef - The reference to the collection to delete.
 * @returns {Promise<void>} A promise that resolves when the batch delete is committed.
 */
export function deleteCollectionNonBlocking(collectionRef: CollectionReference): Promise<void> {
    const promise = getDocs(collectionRef)
        .then(snapshot => {
            if (snapshot.empty) {
                return;
            }
            const batch = writeBatch(collectionRef.firestore);
            snapshot.docs.forEach(doc => {
                batch.delete(doc.ref);
            });
            // Return the promise from batch.commit() to the caller
            return batch.commit();
        })
        .catch(async (error) => {
            // Differentiate between a read error (getDocs) and a write error (commit)
            const isReadError = !('docs' in error); // This is a simple check; may need refinement
            const contextualError = new FirestorePermissionError({
                path: collectionRef.path,
                // If getDocs fails, it's a 'list' op. If commit fails, it's a 'delete' op.
                operation: isReadError ? 'list' : 'delete',
            });
            errorEmitter.emit('permission-error', contextualError);
            // We must re-throw so the caller's .catch() block can trigger if they are awaiting.
            throw error;
        });
    return promise;
}

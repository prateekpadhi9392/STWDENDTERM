import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DATE_PATTERN,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  MAX_AMOUNT,
  MIN_AMOUNT,
  UID_MAX_LENGTH,
  UID_PATTERN,
  UserBudget,
} from '../types/expense';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function assertValidExpenseInput(
  userId: string,
  date: string,
  category: ExpenseCategory,
  amount: number,
) {
  if (!userId || userId.length > UID_MAX_LENGTH || !UID_PATTERN.test(userId)) {
    throw new Error('Invalid authenticated user ID.');
  }
  if (!DATE_PATTERN.test(date)) {
    throw new Error('Date must be in YYYY-MM-DD format.');
  }
  if (!EXPENSE_CATEGORIES.includes(category)) {
    throw new Error('Invalid expense category.');
  }
  if (!Number.isFinite(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw new Error(`Amount must be between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT.toLocaleString('en-IN')}.`);
  }
}

export function subscribeToUserExpenses(
  userId: string,
  onData: (expenses: Expense[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = 'expenses';
  const q = query(collection(db, path), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Expense[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : createdTs;
        return {
          id: docSnap.id,
          userId: String(data.userId ?? ''),
          date: String(data.date ?? ''),
          category: data.category as ExpenseCategory,
          amount: Number(data.amount ?? 0),
          createdAtMs: createdTs,
          updatedAtMs: updatedTs,
        };
      });
      items.sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return b.createdAtMs - a.createdAtMs;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createExpense(params: {
  userId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
}): Promise<string> {
  const cleanAmount = Math.round(params.amount * 100) / 100;
  assertValidExpenseInput(params.userId, params.date, params.category, cleanAmount);
  const path = 'expenses';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: params.userId,
      date: params.date,
      category: params.category,
      amount: cleanAmount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(params: {
  expenseId: string;
  userId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
}): Promise<void> {
  const cleanAmount = Math.round(params.amount * 100) / 100;
  assertValidExpenseInput(params.userId, params.date, params.category, cleanAmount);
  const path = `expenses/${params.expenseId}`;
  try {
    await updateDoc(doc(db, 'expenses', params.expenseId), {
      date: params.date,
      category: params.category,
      amount: cleanAmount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const path = `expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToUserBudget(
  userId: string,
  onData: (budget: UserBudget | null) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `budgets/${userId}`;
  return onSnapshot(
    doc(db, 'budgets', userId),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      const data = docSnap.data();
      const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : createdTs;
      onData({
        userId: String(data.userId ?? userId),
        monthlyBudget: Number(data.monthlyBudget ?? 0),
        createdAtMs: createdTs,
        updatedAtMs: updatedTs,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveUserBudget(params: {
  userId: string;
  monthlyBudget: number;
  exists: boolean;
}): Promise<void> {
  const cleanBudget = Math.round(params.monthlyBudget * 100) / 100;
  if (!params.userId || params.userId.length > UID_MAX_LENGTH || !UID_PATTERN.test(params.userId)) {
    throw new Error('Invalid authenticated user ID.');
  }
  if (!Number.isFinite(cleanBudget) || cleanBudget < MIN_AMOUNT || cleanBudget > MAX_AMOUNT) {
    throw new Error(`Budget must be between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT.toLocaleString('en-IN')}.`);
  }
  const path = `budgets/${params.userId}`;
  try {
    if (params.exists) {
      await updateDoc(doc(db, 'budgets', params.userId), {
        monthlyBudget: cleanBudget,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'budgets', params.userId), {
        userId: params.userId,
        monthlyBudget: cleanBudget,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      params.exists ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

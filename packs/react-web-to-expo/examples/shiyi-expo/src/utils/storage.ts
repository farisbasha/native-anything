import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PracticeRecord, QuestionType, WrongQuestionRecord } from '../types/question';

const WRONG_QUESTIONS_KEY = 'shiyi-math-practice-wrong-questions';
const PRACTICE_RECORDS_KEY = 'shiyi-math-practice-records';

// The web app reads localStorage synchronously. AsyncStorage is async, so the data is loaded once
// into memory before the first render (initStorage) and every write goes to memory and to disk.
const cache: Record<string, unknown> = {};

export async function initStorage(reset = false): Promise<void> {
  if (reset) {
    await AsyncStorage.removeItem(WRONG_QUESTIONS_KEY);
    await AsyncStorage.removeItem(PRACTICE_RECORDS_KEY);
  }
  for (const key of [WRONG_QUESTIONS_KEY, PRACTICE_RECORDS_KEY]) {
    try {
      const value = await AsyncStorage.getItem(key);
      if (value) cache[key] = JSON.parse(value);
    } catch {
      // unreadable data counts as empty, like the web version
    }
  }
}

function readJson<T>(key: string, fallback: T): T {
  return (cache[key] as T | undefined) ?? fallback;
}

function writeJson<T>(key: string, value: T): void {
  cache[key] = value;
  void AsyncStorage.setItem(key, JSON.stringify(value));
}
export function getWrongQuestionRecords(): WrongQuestionRecord[] {
  return readJson<WrongQuestionRecord[]>(WRONG_QUESTIONS_KEY, []);
}

export function getActiveWrongQuestionIds(): string[] {
  return getWrongQuestionRecords()
    .filter((record) => !record.mastered)
    .map((record) => record.questionId);
}

export function saveWrongQuestion(questionId: string): void {
  const now = new Date().toISOString();
  const records = getWrongQuestionRecords();
  const existingRecord = records.find((record) => record.questionId === questionId);

  if (existingRecord) {
    existingRecord.mistakeCount += 1;
    existingRecord.lastMissedAt = now;
    existingRecord.mastered = false;
    writeJson(WRONG_QUESTIONS_KEY, records);
    return;
  }

  writeJson(WRONG_QUESTIONS_KEY, [
    ...records,
    {
      questionId,
      mistakeCount: 1,
      firstMissedAt: now,
      lastMissedAt: now,
      mastered: false,
    },
  ]);
}

export function markWrongQuestionMastered(questionId: string): void {
  const records = getWrongQuestionRecords().map((record) =>
    record.questionId === questionId ? { ...record, mastered: true } : record,
  );

  writeJson(WRONG_QUESTIONS_KEY, records);
}

export function getPracticeRecords(): PracticeRecord[] {
  return readJson<PracticeRecord[]>(PRACTICE_RECORDS_KEY, []);
}

export function savePracticeRecord(record: {
  mode: PracticeRecord["mode"];
  category?: QuestionType;
  total: number;
  correctCount: number;
  durationSeconds: number;
}): void {
  const records = getPracticeRecords();
  const newRecord: PracticeRecord = {
    id: crypto.randomUUID(),
    finishedAt: new Date().toISOString(),
    ...record,
  };

  writeJson(PRACTICE_RECORDS_KEY, [newRecord, ...records].slice(0, 30));
}

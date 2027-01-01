import { useContext } from 'react';
import {
  LendingContext,
  type LendingContextValue,
} from '../context/lendingContextTypes';

export function useLending(): LendingContextValue {
  const ctx = useContext(LendingContext);
  if (!ctx) {
    throw new Error('useLending must be used inside a LendingProvider');
  }
  return ctx;
}

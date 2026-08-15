import { Ionicons } from "@expo/vector-icons";

export type Expense = {
  id: string;
  amount: number;
  category: string;
  note: string;
  date: string;
  payment: string;
  recurringId?: string;
};
export type Draft = Omit<Expense, "id" | "recurringId">;
export type RecurringRule = {
  id: string;
  amount: number;
  category: string;
  note: string;
  payment: string;
  dayOfMonth: number;
};
export type MonthBar = { key: string; label: string; total: number; isCurrent: boolean };

export const STORAGE_KEY = "serene-budget";
export const CATEGORIES = ["Food", "Transport", "Home", "Fun", "Health", "Other"];
export const PAYMENTS = ["Card", "Cash", "Transfer"];
export const COLORS = ["#2D6A4F", "#52B788", "#95D5B2", "#F4A261", "#6C8EAD", "#B7B7A4"];
export const CATEGORY_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  Food: "restaurant-outline",
  Transport: "car-outline",
  Home: "home-outline",
  Fun: "game-controller-outline",
  Health: "fitness-outline",
  Other: "wallet-outline",
};
export const money = (n: number) => `$${n.toFixed(2)}`;
export const catColor = (c: string) => COLORS[CATEGORIES.indexOf(c)] ?? COLORS[5];

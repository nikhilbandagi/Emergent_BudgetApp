import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { format, isSameDay, isSameMonth, parseISO } from "date-fns";

import { storage } from "@/src/utils/storage";

type Expense = { id: string; amount: number; category: string; note: string; date: string; payment: string };
type Draft = Omit<Expense, "id">;

const STORAGE_KEY = "serene-budget";
const CATEGORIES = ["Food", "Transport", "Home", "Fun", "Health", "Other"];
const PAYMENTS = ["Card", "Cash", "Transfer"];
const COLORS = ["#2D6A4F", "#52B788", "#95D5B2", "#F4A261", "#6C8EAD", "#B7B7A4"];
const CATEGORY_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  Food: "restaurant-outline",
  Transport: "car-outline",
  Home: "home-outline",
  Fun: "game-controller-outline",
  Health: "fitness-outline",
  Other: "wallet-outline",
};
const money = (n: number) => `$${n.toFixed(2)}`;
const catColor = (c: string) => COLORS[CATEGORIES.indexOf(c)] ?? COLORS[5];

export default function Index() {
  const [budget, setBudget] = useState(3000);
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeTab, setActiveTab] = useState<"home" | "history" | "budget">("home");
  const [loaded, setLoaded] = useState(false);

  const [showExpense, setShowExpense] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [showBudget, setShowBudget] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastAnim, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setToast(null));
    }, 2200);
  }, [toastAnim]);

  useEffect(() => {
    (async () => {
      const raw = await storage.getItem(STORAGE_KEY, "");
      if (raw) {
        try {
          const data = JSON.parse(raw);
          setBudget(data.budget ?? 3000);
          setLimits(data.limits ?? {});
          setExpenses(Array.isArray(data.expenses) ? data.expenses : []);
        } catch {
          await storage.removeItem(STORAGE_KEY);
        }
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) storage.setItem(STORAGE_KEY, JSON.stringify({ budget, limits, expenses }));
  }, [budget, limits, expenses, loaded]);

  const now = new Date();
  const monthExpenses = useMemo(
    () => expenses.filter((e) => isSameMonth(parseISO(e.date), now)),
    [expenses],
  );
  const spent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const remaining = budget - spent;
  const daysLeft = Math.max(
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1,
    1,
  );
  const safe = Math.max(remaining, 0) / daysLeft;
  const spentToday = monthExpenses
    .filter((e) => isSameDay(parseISO(e.date), now))
    .reduce((s, e) => s + e.amount, 0);

  const byCategory = useMemo(
    () =>
      CATEGORIES.map((category) => ({
        category,
        amount: monthExpenses.filter((e) => e.category === category).reduce((s, e) => s + e.amount, 0),
        limit: limits[category] || 0,
        color: catColor(category),
      })).filter((x) => x.amount > 0 || x.limit > 0),
    [monthExpenses, limits],
  );

  const alerts = byCategory.filter((c) => c.limit > 0 && c.amount / c.limit >= 0.8);

  const history = useMemo(() => {
    const arr: { key: string; label: string; total: number; isCurrent: boolean }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const total = expenses
        .filter((e) => isSameMonth(parseISO(e.date), d))
        .reduce((s, e) => s + e.amount, 0);
      arr.push({ key: format(d, "yyyy-MM"), label: format(d, "MMM"), total, isCurrent: i === 0 });
    }
    return arr;
  }, [expenses]);

  const openAdd = () => {
    setEditing(null);
    setShowExpense(true);
  };
  const openEdit = (expense: Expense) => {
    setEditing(expense);
    setShowExpense(true);
  };
  const saveExpense = (draft: Draft) => {
    if (editing) {
      setExpenses((cur) => cur.map((e) => (e.id === editing.id ? { ...editing, ...draft } : e)));
      showToast("Expense updated");
    } else {
      setExpenses((cur) => [{ ...draft, id: Date.now().toString() }, ...cur]);
      showToast("Expense added");
    }
    setShowExpense(false);
    setEditing(null);
  };
  const confirmDelete = () => {
    if (!confirmId) return;
    setExpenses((cur) => cur.filter((e) => e.id !== confirmId));
    setConfirmId(null);
    setShowExpense(false);
    setEditing(null);
    showToast("Expense deleted");
  };

  const overBudget = remaining < 0;
  const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>SERENEBUDGET</Text>
            <Text style={styles.title}>
              {activeTab === "home" ? "Your month, in balance" : activeTab === "history" ? "Spending over time" : "Budget settings"}
            </Text>
          </View>
          <Pressable testID="settings-button" onPress={() => setShowBudget(true)} style={styles.iconButton}>
            <Ionicons name="options-outline" size={22} color="#2D6A4F" />
          </Pressable>
        </View>

        {activeTab === "home" && (
          <>
            <View style={[styles.heroCard, overBudget && styles.heroCardOver]}>
              <View style={styles.heroTop}>
                <View>
                  <Text style={styles.cardLabel}>{overBudget ? "OVER BUDGET BY" : "REMAINING THIS MONTH"}</Text>
                  <Text testID="remaining-amount" style={styles.remaining}>{money(Math.abs(remaining))}</Text>
                </View>
                <View style={styles.statusPill}>
                  <View style={[styles.dot, overBudget && { backgroundColor: "#FFD6C7" }]} />
                  <Text style={styles.statusText}>{overBudget ? "Over budget" : "On track"}</Text>
                </View>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progress, { width: `${pct}%` }, overBudget && { backgroundColor: "#FFB59E" }]} />
              </View>
              <View style={styles.heroBottom}>
                <Text style={styles.heroMuted}>{money(spent)} spent</Text>
                <Text style={styles.heroMuted}>{money(budget)} monthly budget</Text>
              </View>
            </View>

            <View style={styles.safeCard}>
              <View style={styles.safeIcon}>
                <Ionicons name="sunny-outline" size={23} color="#B86B22" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardLabelDark}>SAFE TO SPEND TODAY</Text>
                <Text testID="safe-to-spend" style={styles.safeAmount}>{money(safe)}</Text>
                <Text style={styles.muted}>
                  {money(spentToday)} spent today · {daysLeft} days left
                </Text>
              </View>
            </View>

            {alerts.length > 0 && (
              <View testID="category-alerts" style={styles.alertCard}>
                <View style={styles.alertHeader}>
                  <Ionicons name="alert-circle-outline" size={18} color="#B86B22" />
                  <Text style={styles.alertTitle}>Heads up on your limits</Text>
                </View>
                {alerts.map((a) => {
                  const ratio = a.amount / a.limit;
                  const over = ratio > 1;
                  return (
                    <Text key={a.category} testID={`alert-${a.category}`} style={styles.alertText}>
                      {over ? "You’ve passed" : "You’re close to"} your {a.category} limit — {money(a.amount)} of {money(a.limit)}.
                    </Text>
                  );
                })}
              </View>
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Spending snapshot</Text>
              <Text style={styles.month}>{format(now, "MMMM yyyy")}</Text>
            </View>
            <View style={styles.chartCard}>
              {byCategory.some((c) => c.amount > 0) ? (
                <>
                  <View style={styles.bars}>
                    {byCategory
                      .filter((c) => c.amount > 0)
                      .map((item) => {
                        const max = Math.max(...byCategory.map((x) => x.amount), 1);
                        return (
                          <View key={item.category} style={styles.barItem}>
                            <View style={styles.barTrack}>
                              <View
                                style={[
                                  styles.barFill,
                                  { height: `${Math.max((item.amount / max) * 100, 8)}%`, backgroundColor: item.color },
                                ]}
                              />
                            </View>
                            <Text style={styles.barLabel}>{item.category.slice(0, 5)}</Text>
                          </View>
                        );
                      })}
                  </View>
                  <View style={styles.legend}>
                    {byCategory
                      .filter((c) => c.amount > 0)
                      .slice(0, 4)
                      .map((item) => (
                        <View key={item.category} style={styles.legendItem}>
                          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                          <Text style={styles.legendText}>
                            {item.category} {money(item.amount)}
                          </Text>
                        </View>
                      ))}
                  </View>
                </>
              ) : (
                <View style={styles.emptyChart}>
                  <Ionicons name="pie-chart-outline" size={28} color="#95D5B2" />
                  <Text style={styles.emptyTitle}>Your spending story starts here</Text>
                  <Text style={styles.muted}>Add an expense to see your categories grow.</Text>
                </View>
              )}
            </View>

            {byCategory.some((c) => c.limit > 0) && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Category limits</Text>
                </View>
                <View style={styles.chartCard}>
                  {byCategory
                    .filter((c) => c.limit > 0)
                    .map((item) => {
                      const ratio = item.limit > 0 ? item.amount / item.limit : 0;
                      const barColor = ratio > 1 ? "#D90429" : ratio >= 0.8 ? "#F4A261" : item.color;
                      return (
                        <View key={item.category} testID={`limit-progress-${item.category}`} style={styles.limitProgressRow}>
                          <View style={styles.limitProgressTop}>
                            <Text style={styles.limitProgressName}>{item.category}</Text>
                            <Text style={[styles.limitProgressValue, ratio > 1 && { color: "#D90429" }]}>
                              {money(item.amount)} / {money(item.limit)}
                            </Text>
                          </View>
                          <View style={styles.limitTrack}>
                            <View style={[styles.limitFill, { width: `${Math.min(ratio * 100, 100)}%`, backgroundColor: barColor }]} />
                          </View>
                        </View>
                      );
                    })}
                </View>
              </>
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent expenses</Text>
              <Text style={styles.month}>{monthExpenses.length} this month</Text>
            </View>
            <View style={styles.expenseCard}>
              {monthExpenses.length ? (
                monthExpenses.slice(0, 6).map((item, idx, arr) => (
                  <Pressable
                    testID={`expense-${item.id}`}
                    key={item.id}
                    onPress={() => openEdit(item)}
                    onLongPress={() => setConfirmId(item.id)}
                    style={[styles.expenseRow, idx === arr.length - 1 && { borderBottomWidth: 0 }]}
                  >
                    <View style={[styles.categoryIcon, { backgroundColor: `${catColor(item.category)}22` }]}>
                      <Ionicons name={CATEGORY_ICON[item.category] ?? "wallet-outline"} size={20} color={catColor(item.category)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.expenseName}>{item.note || item.category}</Text>
                      <Text style={styles.muted}>
                        {item.category} · {format(parseISO(item.date), "MMM d")} · {item.payment}
                      </Text>
                    </View>
                    <Text style={styles.expenseAmount}>-{money(item.amount)}</Text>
                  </Pressable>
                ))
              ) : (
                <View style={styles.emptyExpenses}>
                  <Text style={styles.emptyTitle}>No expenses yet</Text>
                  <Text style={styles.muted}>Tap the button below whenever you spend.</Text>
                </View>
              )}
            </View>
          </>
        )}

        {activeTab === "history" && (
          <HistoryPanel history={history} />
        )}

        {activeTab === "budget" && (
          <BudgetPanel
            budget={budget}
            limits={limits}
            onSave={(value, nextLimits) => {
              setBudget(value);
              setLimits(nextLimits);
              setActiveTab("home");
              showToast("Budget saved");
            }}
          />
        )}
      </ScrollView>

      {activeTab === "home" && (
        <Pressable
          testID="add-expense-button"
          onPress={openAdd}
          style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.96 }], opacity: 0.9 }]}
        >
          <Ionicons name="add" size={26} color="#FFFFFF" />
          <Text style={styles.fabText}>Add expense</Text>
        </Pressable>
      )}

      <View style={styles.tabs}>
        <Pressable testID="home-tab" onPress={() => setActiveTab("home")} style={styles.tab}>
          <Ionicons name="grid-outline" size={21} color={activeTab === "home" ? "#2D6A4F" : "#9BAEA1"} />
          <Text style={[styles.tabText, activeTab === "home" && styles.tabActive]}>Overview</Text>
        </Pressable>
        <Pressable testID="history-tab" onPress={() => setActiveTab("history")} style={styles.tab}>
          <Ionicons name="trending-up-outline" size={21} color={activeTab === "history" ? "#2D6A4F" : "#9BAEA1"} />
          <Text style={[styles.tabText, activeTab === "history" && styles.tabActive]}>History</Text>
        </Pressable>
        <Pressable testID="budget-tab" onPress={() => setActiveTab("budget")} style={styles.tab}>
          <Ionicons name="leaf-outline" size={21} color={activeTab === "budget" ? "#2D6A4F" : "#9BAEA1"} />
          <Text style={[styles.tabText, activeTab === "budget" && styles.tabActive]}>Budget</Text>
        </Pressable>
      </View>

      <ExpenseModal
        visible={showExpense}
        editing={editing}
        onClose={() => {
          setShowExpense(false);
          setEditing(null);
        }}
        onSave={saveExpense}
        onDelete={(id) => setConfirmId(id)}
      />

      <Modal visible={showBudget} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <BudgetPanel
                budget={budget}
                limits={limits}
                onSave={(value, nextLimits) => {
                  setBudget(value);
                  setLimits(nextLimits);
                  setShowBudget(false);
                  showToast("Budget saved");
                }}
              />
              <Pressable onPress={() => setShowBudget(false)} style={styles.closeButton}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!confirmId} animationType="fade" transparent>
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="trash-outline" size={24} color="#D90429" />
            </View>
            <Text style={styles.confirmTitle}>Delete this expense?</Text>
            <Text style={styles.confirmBody}>It will be removed from your monthly total. This can’t be undone.</Text>
            <Pressable testID="confirm-delete-button" onPress={confirmDelete} style={styles.dangerButton}>
              <Text style={styles.dangerText}>Delete</Text>
            </Pressable>
            <Pressable testID="cancel-delete-button" onPress={() => setConfirmId(null)} style={styles.confirmCancel}>
              <Text style={styles.confirmCancelText}>Keep it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {toast && (
        <Animated.View
          testID="toast"
          pointerEvents="none"
          style={[
            styles.toast,
            { opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] },
          ]}
        >
          <Ionicons name="checkmark-circle" size={18} color="#95D5B2" />
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

function HistoryPanel({ history }: { history: { key: string; label: string; total: number; isCurrent: boolean }[] }) {
  const max = Math.max(...history.map((h) => h.total), 1);
  const active = history.filter((h) => h.total > 0);
  const avg = active.length ? active.reduce((s, h) => s + h.total, 0) / active.length : 0;
  const highest = history.reduce((a, b) => (b.total > a.total ? b : a), history[0]);

  return (
    <View>
      <View style={styles.trendStatsRow}>
        <View style={styles.trendStat}>
          <Text style={styles.cardLabelDark}>MONTHLY AVERAGE</Text>
          <Text testID="trend-average" style={styles.trendStatValue}>{money(avg)}</Text>
        </View>
        <View style={styles.trendStat}>
          <Text style={styles.cardLabelDark}>HIGHEST MONTH</Text>
          <Text testID="trend-highest" style={styles.trendStatValue}>{highest.total > 0 ? highest.label : "—"}</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Last 6 months</Text>
      </View>
      <View style={styles.chartCard}>
        <View style={styles.trendBars}>
          {history.map((h) => (
            <View key={h.key} testID={`trend-${h.key}`} style={styles.trendBarItem}>
              <Text style={styles.trendAmount}>{h.total > 0 ? `$${Math.round(h.total)}` : ""}</Text>
              <View style={styles.trendTrack}>
                <View
                  style={[
                    styles.trendFill,
                    {
                      height: `${Math.max((h.total / max) * 100, h.total > 0 ? 6 : 0)}%`,
                      backgroundColor: h.isCurrent ? "#2D6A4F" : "#95D5B2",
                    },
                  ]}
                />
              </View>
              <Text style={[styles.trendLabel, h.isCurrent && styles.trendLabelActive]}>{h.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {active.length === 0 && (
        <View style={styles.historyEmpty}>
          <Ionicons name="trending-up-outline" size={28} color="#95D5B2" />
          <Text style={styles.emptyTitle}>No history yet</Text>
          <Text style={styles.muted}>Your monthly trends appear as you track spending.</Text>
        </View>
      )}
    </View>
  );
}

function BudgetPanel({
  budget,
  limits,
  onSave,
}: {
  budget: number;
  limits: Record<string, number>;
  onSave: (value: number, limits: Record<string, number>) => void;
}) {
  const [value, setValue] = useState(String(budget));
  const [next, setNext] = useState(limits);
  return (
    <View>
      <Text style={styles.panelIntro}>Set a monthly plan that feels realistic.</Text>
      <Text style={styles.inputLabel}>MONTHLY BUDGET</Text>
      <View style={styles.moneyInput}>
        <Text style={styles.currency}>$</Text>
        <TextInput
          testID="budget-input"
          value={value}
          onChangeText={setValue}
          keyboardType="decimal-pad"
          style={styles.moneyText}
        />
      </View>
      <Text style={[styles.inputLabel, { marginTop: 24 }]}>
        CATEGORY LIMITS <Text style={styles.optional}>OPTIONAL</Text>
      </Text>
      {CATEGORIES.map((category) => (
        <View key={category} style={styles.limitRow}>
          <Text style={styles.limitName}>{category}</Text>
          <View style={styles.limitInput}>
            <Text style={styles.currency}>$</Text>
            <TextInput
              testID={`limit-${category}`}
              placeholder="No limit"
              placeholderTextColor="#9BAEA1"
              value={next[category] ? String(next[category]) : ""}
              onChangeText={(v) => setNext({ ...next, [category]: Number(v) || 0 })}
              keyboardType="decimal-pad"
              style={styles.limitField}
            />
          </View>
        </View>
      ))}
      <Pressable testID="save-budget-button" onPress={() => onSave(Number(value) || 0, next)} style={styles.primaryButton}>
        <Text style={styles.primaryText}>Save budget</Text>
      </Pressable>
    </View>
  );
}

function ExpenseModal({
  visible,
  editing,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  editing: Expense | null;
  onClose: () => void;
  onSave: (e: Draft) => void;
  onDelete: (id: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState(PAYMENTS[0]);
  const [date, setDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    if (visible) {
      setAmount(editing ? String(editing.amount) : "");
      setCategory(editing ? editing.category : CATEGORIES[0]);
      setNote(editing ? editing.note : "");
      setPayment(editing ? editing.payment : PAYMENTS[0]);
      setDate(editing ? parseISO(editing.date) : new Date());
      setShowPicker(false);
    }
  }, [visible, editing]);

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (event.type === "set" && selected) setDate(selected);
  };

  const valid = Number(amount) > 0;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalBackdrop}>
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>{editing ? "Edit expense" : "Add expense"}</Text>
                <Text style={styles.muted}>Keep your month in view.</Text>
              </View>
              <Pressable testID="close-expense-modal" onPress={onClose} style={styles.xButton}>
                <Ionicons name="close" size={22} color="#526E5D" />
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>AMOUNT</Text>
            <View style={styles.moneyInput}>
              <Text style={styles.currency}>$</Text>
              <TextInput
                testID="expense-amount"
                autoFocus={!editing}
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                placeholderTextColor="#9BAEA1"
                keyboardType="decimal-pad"
                style={styles.moneyText}
              />
            </View>

            <Text style={styles.inputLabel}>CATEGORY</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((item) => (
                <Pressable
                  testID={`category-${item}`}
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[styles.chip, category === item && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, category === item && styles.chipTextSelected]}>{item}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.inputLabel}>DATE</Text>
            <Pressable testID="expense-date-button" onPress={() => setShowPicker((s) => !s)} style={styles.dateButton}>
              <Ionicons name="calendar-outline" size={20} color="#2D6A4F" />
              <Text style={styles.dateText}>{format(date, "EEEE, MMM d, yyyy")}</Text>
              <Ionicons name={showPicker ? "chevron-up" : "chevron-down"} size={18} color="#9BAEA1" />
            </Pressable>
            {showPicker && (
              <View style={Platform.OS === "ios" ? styles.iosPicker : undefined}>
                <DateTimePicker
                  testID="date-time-picker"
                  value={date}
                  mode="date"
                  display={Platform.OS === "ios" ? "inline" : "default"}
                  maximumDate={new Date()}
                  onChange={onDateChange}
                  accentColor="#2D6A4F"
                />
                {Platform.OS === "ios" && (
                  <Pressable testID="date-done-button" onPress={() => setShowPicker(false)} style={styles.dateDone}>
                    <Text style={styles.dateDoneText}>Done</Text>
                  </Pressable>
                )}
              </View>
            )}

            <Text style={styles.inputLabel}>NOTE</Text>
            <TextInput
              testID="expense-note"
              value={note}
              onChangeText={setNote}
              placeholder="What was it for?"
              placeholderTextColor="#9BAEA1"
              style={styles.textInput}
            />

            <Text style={styles.inputLabel}>PAYMENT METHOD</Text>
            <View style={styles.chips}>
              {PAYMENTS.map((item) => (
                <Pressable
                  testID={`payment-${item}`}
                  key={item}
                  onPress={() => setPayment(item)}
                  style={[styles.chip, payment === item && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, payment === item && styles.chipTextSelected]}>{item}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              testID="save-expense-button"
              onPress={() =>
                valid && onSave({ amount: Number(amount), category, note, payment, date: date.toISOString() })
              }
              style={[styles.primaryButton, !valid && { opacity: 0.5 }]}
            >
              <Text style={styles.primaryText}>{editing ? "Save changes" : "Save expense"}</Text>
            </Pressable>

            {editing && (
              <Pressable testID="delete-expense-button" onPress={() => onDelete(editing.id)} style={styles.deleteLink}>
                <Ionicons name="trash-outline" size={18} color="#D90429" />
                <Text style={styles.deleteLinkText}>Delete expense</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F4F7F4" },
  container: { padding: 24, paddingBottom: 150 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  eyebrow: { fontSize: 11, letterSpacing: 2, fontWeight: "700", color: "#52B788", marginBottom: 8 },
  title: { color: "#1B2A22", fontSize: 26, fontWeight: "700", letterSpacing: -0.6 },
  iconButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#EAF4EE", alignItems: "center", justifyContent: "center" },
  heroCard: { backgroundColor: "#2D6A4F", borderRadius: 24, padding: 22, shadowColor: "#2D6A4F", shadowOpacity: 0.15, shadowRadius: 16, elevation: 4 },
  heroCardOver: { backgroundColor: "#B5482F" },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardLabel: { color: "#A9DDBF", fontSize: 11, letterSpacing: 1.3, fontWeight: "700" },
  cardLabelDark: { color: "#526E5D", fontSize: 11, letterSpacing: 1.2, fontWeight: "700" },
  remaining: { color: "#FFFFFF", fontSize: 38, fontWeight: "700", marginTop: 8 },
  statusPill: { backgroundColor: "#FFFFFF22", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7, flexDirection: "row", alignItems: "center" },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#95D5B2", marginRight: 6 },
  statusText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  progressTrack: { height: 8, backgroundColor: "#FFFFFF26", borderRadius: 4, marginTop: 26, overflow: "hidden" },
  progress: { height: "100%", backgroundColor: "#95D5B2", borderRadius: 4 },
  heroBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  heroMuted: { color: "#D8F3E3", fontSize: 13 },
  muted: { color: "#6E8577", fontSize: 13 },
  safeCard: { marginTop: 16, padding: 18, backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 13 },
  safeIcon: { backgroundColor: "#FFF1DF", width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  safeAmount: { color: "#1B2A22", fontSize: 24, fontWeight: "700", marginTop: 3, marginBottom: 2 },
  alertCard: { marginTop: 16, backgroundColor: "#FFF6EC", borderColor: "#F4D9BC", borderWidth: 1, borderRadius: 18, padding: 16 },
  alertHeader: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 },
  alertTitle: { color: "#8A5219", fontSize: 14, fontWeight: "700" },
  alertText: { color: "#8A5219", fontSize: 13, lineHeight: 20, marginBottom: 2 },
  sectionHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 30, marginBottom: 12 },
  sectionTitle: { color: "#1B2A22", fontSize: 19, fontWeight: "700" },
  month: { color: "#6E8577", fontSize: 12 },
  chartCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20, borderColor: "#D8E6DC", borderWidth: 1 },
  bars: { height: 145, flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end" },
  barItem: { height: "100%", alignItems: "center", justifyContent: "flex-end", width: 38 },
  barTrack: { height: 112, width: 22, backgroundColor: "#F0F5F1", borderRadius: 11, justifyContent: "flex-end", overflow: "hidden" },
  barFill: { width: "100%", borderRadius: 11 },
  barLabel: { color: "#6E8577", fontSize: 10, marginTop: 8 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 18, paddingTop: 15, borderTopWidth: 1, borderTopColor: "#EDF3EE" },
  legendItem: { flexDirection: "row", alignItems: "center" },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  legendText: { color: "#526E5D", fontSize: 12 },
  emptyChart: { alignItems: "center", paddingVertical: 26, gap: 8 },
  emptyTitle: { color: "#1B2A22", fontSize: 15, fontWeight: "600" },
  limitProgressRow: { marginBottom: 16 },
  limitProgressTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  limitProgressName: { color: "#1B2A22", fontSize: 14, fontWeight: "600" },
  limitProgressValue: { color: "#526E5D", fontSize: 13, fontWeight: "600" },
  limitTrack: { height: 8, backgroundColor: "#F0F5F1", borderRadius: 4, overflow: "hidden" },
  limitFill: { height: "100%", borderRadius: 4 },
  expenseCard: { backgroundColor: "#FFFFFF", borderRadius: 20, borderColor: "#D8E6DC", borderWidth: 1, paddingHorizontal: 16 },
  expenseRow: { minHeight: 72, flexDirection: "row", alignItems: "center", borderBottomColor: "#EDF3EE", borderBottomWidth: 1, gap: 12 },
  categoryIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  expenseName: { color: "#1B2A22", fontSize: 15, fontWeight: "600", marginBottom: 4 },
  expenseAmount: { color: "#D05D46", fontSize: 15, fontWeight: "700" },
  emptyExpenses: { alignItems: "center", paddingVertical: 26, gap: 7 },
  trendStatsRow: { flexDirection: "row", gap: 14 },
  trendStat: { flex: 1, backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 18, padding: 16 },
  trendStatValue: { color: "#1B2A22", fontSize: 22, fontWeight: "700", marginTop: 6 },
  trendBars: { height: 180, flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end" },
  trendBarItem: { flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" },
  trendAmount: { color: "#526E5D", fontSize: 10, fontWeight: "600", marginBottom: 6 },
  trendTrack: { height: 120, width: 26, backgroundColor: "#F0F5F1", borderRadius: 13, justifyContent: "flex-end", overflow: "hidden" },
  trendFill: { width: "100%", borderRadius: 13 },
  trendLabel: { color: "#9BAEA1", fontSize: 11, marginTop: 8, fontWeight: "600" },
  trendLabelActive: { color: "#2D6A4F" },
  historyEmpty: { alignItems: "center", paddingVertical: 30, gap: 8 },
  fab: { position: "absolute", bottom: 80, right: 24, height: 54, paddingHorizontal: 19, borderRadius: 27, backgroundColor: "#2D6A4F", flexDirection: "row", alignItems: "center", gap: 7, shadowColor: "#1B4332", shadowOpacity: 0.25, shadowRadius: 10, elevation: 5 },
  fabText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  tabs: { position: "absolute", bottom: 0, left: 0, right: 0, height: 68, backgroundColor: "#FFFFFF", borderTopColor: "#D8E6DC", borderTopWidth: 1, flexDirection: "row", justifyContent: "space-around", paddingTop: 10 },
  tab: { alignItems: "center", minWidth: 70, gap: 4 },
  tabText: { color: "#9BAEA1", fontSize: 12, fontWeight: "600" },
  tabActive: { color: "#2D6A4F" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "#17332666" },
  sheet: { maxHeight: "92%", backgroundColor: "#F9FCF9", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 22 },
  sheetTitle: { color: "#1B2A22", fontSize: 25, fontWeight: "700", marginBottom: 5 },
  xButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#EAF4EE", alignItems: "center", justifyContent: "center" },
  inputLabel: { color: "#526E5D", fontSize: 11, letterSpacing: 1.2, fontWeight: "700", marginTop: 14, marginBottom: 8 },
  moneyInput: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 16, height: 60, paddingHorizontal: 17 },
  currency: { color: "#2D6A4F", fontSize: 22, fontWeight: "700" },
  moneyText: { flex: 1, color: "#1B2A22", fontSize: 29, fontWeight: "700", paddingLeft: 8 },
  textInput: { backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 14, height: 50, paddingHorizontal: 15, color: "#1B2A22", fontSize: 15 },
  dateButton: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 14, height: 52, paddingHorizontal: 15 },
  dateText: { flex: 1, color: "#1B2A22", fontSize: 15, fontWeight: "600" },
  iosPicker: { backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 16, marginTop: 10, padding: 8 },
  dateDone: { alignSelf: "flex-end", paddingHorizontal: 18, paddingVertical: 8 },
  dateDoneText: { color: "#2D6A4F", fontWeight: "700", fontSize: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 3 },
  chip: { paddingHorizontal: 14, height: 38, borderRadius: 19, borderColor: "#D8E6DC", borderWidth: 1, justifyContent: "center", backgroundColor: "#FFFFFF" },
  chipSelected: { backgroundColor: "#EAF4EE", borderColor: "#52B788" },
  chipText: { color: "#526E5D", fontSize: 13, fontWeight: "600" },
  chipTextSelected: { color: "#2D6A4F" },
  primaryButton: { height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#2D6A4F", marginTop: 24 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  deleteLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16, paddingVertical: 6 },
  deleteLinkText: { color: "#D90429", fontSize: 15, fontWeight: "600" },
  panelIntro: { color: "#526E5D", fontSize: 15, marginBottom: 20 },
  optional: { color: "#95D5B2", fontSize: 10 },
  limitRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  limitName: { color: "#1B2A22", fontSize: 15, fontWeight: "500" },
  limitInput: { width: 120, height: 44, borderRadius: 12, borderColor: "#D8E6DC", borderWidth: 1, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", paddingHorizontal: 9 },
  limitField: { flex: 1, color: "#1B2A22", fontSize: 15, paddingLeft: 4 },
  closeButton: { alignItems: "center", padding: 15 },
  closeText: { color: "#2D6A4F", fontWeight: "700" },
  confirmBackdrop: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#17332688", padding: 32 },
  confirmCard: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 24, width: "100%", alignItems: "center" },
  confirmIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#FCE8E4", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  confirmTitle: { color: "#1B2A22", fontSize: 19, fontWeight: "700", marginBottom: 8 },
  confirmBody: { color: "#6E8577", fontSize: 14, textAlign: "center", lineHeight: 20, marginBottom: 20 },
  dangerButton: { height: 52, borderRadius: 16, backgroundColor: "#D90429", alignItems: "center", justifyContent: "center", width: "100%" },
  dangerText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  confirmCancel: { paddingVertical: 14 },
  confirmCancelText: { color: "#526E5D", fontSize: 15, fontWeight: "600" },
  toast: { position: "absolute", top: 60, alignSelf: "center", backgroundColor: "#1B2A22", borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
  toastText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
});
